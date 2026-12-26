# Stores halftone prints in a palette of two dozen tones, as lossless WebP. The files are overwritten, and the reduction cannot be undone.
#
#     python scripts/shrink_prints.py <picture or folder> ...      needs numpy and Pillow
#
# A print is ink, red and paper, and a few steps between them along the edges of the dots. An ordinary WebP spends its bytes on describing
# the dots; a palette keeps their edges sharp in about two thirds of the space. It is found by k-means on colour and opacity together, so
# every tone keeps its true mean and the paper its warmth. A picture that would not become smaller is left as it is. Not for pictures with
# soft tones, such as the prints of the 3D pieces.
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image

TONES = 24
ROUNDS = 8
# The three inks of every print, and nothing at all. Each keeps a tone of its own, or the search would mix the flat black with the darkest red
# and print it brown.
INKS = np.array([[22, 18, 14, 255], [243, 237, 227, 255], [201, 36, 27, 255], [0, 0, 0, 0]], np.float32)


# The same picture in a palette of `tones` tones. Colours are weighed by their opacity, so what is hardly visible has hardly a say.
def reduce(picture, tones=TONES):
    pixels = np.asarray(picture.convert('RGBA')).astype(np.float32)
    opacity = pixels[..., 3:] / 255
    flat = np.concatenate([pixels[..., :3] * opacity, pixels[..., 3:]], -1).reshape(-1, 4)
    # Pixels that are almost alike are counted once, which makes the search quick.
    cells, where, counts = np.unique((flat / 3).round().astype(np.int32), axis=0, return_inverse=True, return_counts=True)
    where = where.reshape(-1)
    means = np.zeros((len(cells), 4))
    np.add.at(means, where, flat)
    means = (means / counts[:, None]).astype(np.float32)

    start = np.asarray(picture.convert('RGBA').quantize(tones, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert('RGBA')).astype(np.float32)
    found = np.unique(np.concatenate([start[..., :3] * (start[..., 3:] / 255), start[..., 3:]], -1).reshape(-1, 4), axis=0)
    # Every ink as this picture has it. The tones that lie furthest from the inks are the ones that the inks cannot stand for.
    inks = INKS.copy()
    for index, ink in enumerate(INKS):
        near = np.abs(means - ink).max(1) < 14
        if near.any():
            inks[index] = np.average(means[near], axis=0, weights=counts[near])
    distance = ((found[:, None] - inks[None]) ** 2).sum(-1).min(1)
    centres = np.concatenate([inks, found[np.argsort(-distance)][:tones - len(inks)]])
    for _ in range(ROUNDS):
        nearest = ((means[:, None] - centres[None]) ** 2).sum(-1).argmin(1)
        for index in range(len(inks), len(centres)):
            members = nearest == index
            if members.any():
                centres[index] = np.average(means[members], axis=0, weights=counts[members])

    chosen = centres[((means[:, None] - centres[None]) ** 2).sum(-1).argmin(1)][where]
    alpha = chosen[:, 3:]
    colour = np.where(alpha > 0, chosen[:, :3] / np.maximum(alpha, 1e-3) * 255, 0)
    out = np.concatenate([colour, alpha], -1).round().clip(0, 255).astype(np.uint8).reshape(pixels.shape)
    out[out[..., 3] < 4] = 0
    return Image.fromarray(out)


# The bytes of a print as a lossless WebP.
def pack(picture):
    buffer = io.BytesIO()
    reduce(picture).save(buffer, 'WEBP', lossless=True, method=6)
    return buffer.getvalue()


if __name__ == '__main__':
    names = [name for argument in sys.argv[1:] for name in (sorted(Path(argument).glob('*.webp')) if Path(argument).is_dir() else [Path(argument)])]
    before = after = 0
    for name in names:
        size = name.stat().st_size
        packed = pack(Image.open(name))
        if len(packed) < size * 0.9:
            name.write_bytes(packed)
        before += size
        after += name.stat().st_size
        print(f'{name.name:28} {size // 1024:4} -> {name.stat().st_size // 1024:3} kB')
    print(f'{before // 1024} -> {after // 1024} kB')
