# Pastes up the wall of old papers that lies behind the CV: python paste_wall.py <fonts folder> <public/images folder> <out folder>
# Everything on it is made here: the papers are drawn, the prints are the site's own halftone cut-outs, and the columns are set with the
# site's own copy, sentence after sentence. Nothing on the wall is made-up text: whoever reads it, or has it read by a machine, reads the
# owner's words. Run it from the repository.
import math
import random
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONTS, IMAGES, OUT = (Path(argument) for argument in sys.argv[1:4])
dice = random.Random(1926)

INK = (52, 44, 37)
CORE = (246, 240, 228)
NEWSPRINT = (222, 210, 186)
PALE = (232, 224, 206)
KRAFT = (201, 176, 136)
GREEN = (199, 205, 178)
BLUE = (196, 202, 200)
SLATE = (96, 86, 75)
# How far the finished wall is faded towards one flat paper, and which paper that is.
FADE, GROUND = 0.42, (221, 210, 188)


# The profile and the summary of every project, in both languages, as they stand in the site's records.
def records():
    string = r"'((?:[^'\\]|\\.)*)'"
    pairs = []
    for name in ('profile.ts', 'projects.ts'):
        text = Path('src/lib', name).read_text(encoding='utf-8')
        pairs += re.findall(rf"(?:summary|SUMMARY)\b[^'(]*\bbi\(\s*{string},\s*{string}", text)
    assert len(pairs) > 10, 'the records are written differently now'
    return tuple([part.replace("\\'", "'") for part in language] for language in zip(*pairs))


ENGLISH, CHINESE = records()


# A font file at a size and, where the file is variable, a weight.
def face(name, size, weight=None):
    font = ImageFont.truetype(str(FONTS / name), size)
    if weight:
        try:
            font.set_variation_by_axes([weight] if len(font.get_variation_axes()) == 1 else [weight, 62.5])
        except OSError:
            pass
    return font


# A ragged line between two points: slow waves with short fibres on top.
def rip(start, end, depth, step=6):
    length = math.dist(start, end)
    count = max(2, int(length / step))
    across = ((end[1] - start[1]) / length, -(end[0] - start[0]) / length)
    waves = [dice.uniform(-1, 1) for _ in range(count // 9 + 3)]
    points = []
    for index in range(count):
        place = index / 9
        low, high = waves[int(place)], waves[int(place) + 1]
        part = place - int(place)
        wave = low + (high - low) * part * part * (3 - 2 * part)
        offset = (wave * 0.6 + dice.uniform(-0.4, 0.4)) * depth
        share = index / count
        points.append((start[0] + (end[0] - start[0]) * share + across[0] * offset, start[1] + (end[1] - start[1]) * share + across[1] * offset))
    return points


# A mask for a sheet: every side is torn by `depth`, and `grow` moves the whole rip outwards.
def torn_mask(size, inset, depth, grow=0.0):
    width, height = size
    left, top, right, bottom = inset - grow, inset - grow, width - inset + grow, height - inset + grow
    corners = [(left, top), (right, top), (right, bottom), (left, bottom)]
    outline = [point for index in range(4) for point in rip(corners[index], corners[(index + 1) % 4], depth)]
    mask = Image.new('L', (width * 2, height * 2), 0)
    ImageDraw.Draw(mask).polygon([(x * 2, y * 2) for x, y in outline], fill=255)
    return mask.resize(size, Image.LANCZOS)


# Fine mottling, so no sheet is one flat colour.
def mottle(image, strength=7):
    width, height = image.size
    noise = np.random.default_rng(dice.randrange(1 << 30)).normal(0, 1, (height // 3 + 1, width // 3 + 1))
    grain = Image.fromarray(np.clip(128 + noise * 40, 0, 255).astype('uint8')).resize((width, height), Image.BICUBIC)
    shade = (np.asarray(grain, dtype=np.float32) - 128) / 40 * strength
    return Image.fromarray(np.clip(np.asarray(image, dtype=np.float32) + shade[..., None], 0, 255).astype('uint8'))


# Columns of small type, set solid as in a newspaper: the records one after another from a chance beginning, a rule between them.
def columns(sheet, box, count, size, chinese=False, ink=INK):
    draw = ImageDraw.Draw(sheet)
    left, top, right, bottom = box
    gap = size * 1.6
    width = (right - left - gap * (count - 1)) / count
    font = face('serifhk.ttf', size, 500) if chinese else face('elite.ttf', size)
    copy = CHINESE if chinese else ENGLISH
    # Each piece is measured once: a wall holds several thousand of them.
    lengths = {}
    story, pieces = dice.randrange(len(copy)), []
    for column in range(count):
        x = left + column * (width + gap)
        y = top
        while y < bottom:
            if not pieces:
                draw.line((x, y + size * 0.6, x + width, y + size * 0.6), fill=ink, width=1)
                y += size * 1.35
                story = (story + 1) % len(copy)
                # Latin words stay whole within Chinese copy.
                pieces = re.findall(r"[A-Za-z0-9.+#’'/-]+ ?|.", copy[story]) if chinese else [word + ' ' for word in copy[story].split()]
            line, used = '', 0
            while pieces:
                piece = pieces[0]
                if piece not in lengths:
                    lengths[piece] = font.getlength(piece)
                if line and used + lengths[piece] > width:
                    break
                line += pieces.pop(0)
                used += lengths[piece]
            draw.text((x, y), line, font=font, fill=ink)
            y += size * 1.35


# Newsprint: a heavy headline over columns.
def newspaper(size, headline, head_size, count=3, body=11, chinese=False, paper=NEWSPRINT):
    sheet = Image.new('RGB', size, paper)
    draw = ImageDraw.Draw(sheet)
    pad = 46
    top = pad
    if headline:
        font = face('serifhk.ttf', head_size, 900) if chinese else face('display.ttf', head_size, 900)
        box = draw.textbbox((0, 0), headline, font=font)
        draw.text((pad - box[0], pad - box[1]), headline, font=font, fill=INK)
        top = pad + box[3] - box[1] + 30
        draw.rectangle((pad, top - 14, size[0] - pad, top - 9), fill=INK)
    columns(sheet, (pad, top, size[0] - pad, size[1] - pad), count, body, chinese)
    return sheet


# Squared paper from an exercise book.
def squared(size, paper=PALE, line=(170, 184, 180), cell=26):
    sheet = Image.new('RGB', size, paper)
    draw = ImageDraw.Draw(sheet)
    for x in range(0, size[0], cell):
        draw.line((x, 0, x, size[1]), fill=line, width=2 if (x // cell) % 5 == 0 else 1)
    for y in range(0, size[1], cell):
        draw.line((0, y, size[0], y), fill=line, width=2 if (y // cell) % 5 == 0 else 1)
    return sheet


# One enormous character or word, printed to be cropped.
def poster(size, text, font, paper, ink, offset=(0, 0)):
    sheet = Image.new('RGB', size, paper)
    draw = ImageDraw.Draw(sheet)
    box = draw.textbbox((0, 0), text, font=font)
    x = (size[0] - box[2] - box[0]) / 2 + offset[0]
    y = (size[1] - box[3] - box[1]) / 2 + offset[1]
    draw.text((x, y), text, font=font, fill=ink)
    return sheet


# One of the site's halftone prints, turned to a single brown-black ink and laid on a sheet.
def printed(sheet, name, place, width, strength=0.8):
    print_image = Image.open(IMAGES / 'press' / f'{name}.webp').convert('RGBA')
    print_image = print_image.resize((width, round(print_image.height * width / print_image.width)), Image.LANCZOS)
    grey = np.asarray(print_image.convert('L'), dtype=np.float32) / 255
    alpha = np.asarray(print_image.getchannel('A'), dtype=np.float32) / 255
    layer = Image.new('RGB', print_image.size, INK)
    mask = Image.fromarray(((1 - grey) * alpha * strength * 255).astype('uint8'))
    sheet.paste(layer, place, mask)
    return sheet


# Pastes a sheet on the wall: turned, torn, with its white core showing and a soft shadow under it.
def paste(wall, sheet, centre, angle, depth=9, core=9):
    margin = 40
    size = (sheet.width + margin * 2, sheet.height + margin * 2)
    face_mask = torn_mask(size, margin + 6, depth)
    core_mask = torn_mask(size, margin + 6, depth, core)
    body = Image.new('RGB', size, CORE)
    padded = Image.new('RGB', size, CORE)
    padded.paste(mottle(sheet), (margin, margin))
    body.paste(padded, (0, 0), face_mask)
    whole = Image.fromarray(np.maximum(np.asarray(face_mask), np.asarray(core_mask)))
    body = body.rotate(angle, Image.BICUBIC, expand=True, fillcolor=CORE)
    whole = whole.rotate(angle, Image.BICUBIC, expand=True, fillcolor=0)
    x, y = round(centre[0] - body.width / 2), round(centre[1] - body.height / 2)
    shadow = whole.filter(ImageFilter.GaussianBlur(9)).point(lambda value: value * 0.42)
    wall.paste(Image.new('RGB', body.size, (38, 29, 22)), (x + 6, y + 10), shadow)
    wall.paste(body, (x, y), whole)


# Creases the whole wall with the same sheet the site is printed on, then fades it back until it is only a ground.
def age(wall):
    folds = Image.open(IMAGES / 'opening' / 'paper-crease.webp').convert('RGBA')
    crease = Image.new('RGBA', folds.size, (128, 128, 128, 255))
    crease.alpha_composite(folds)
    crease = crease.convert('L').filter(ImageFilter.GaussianBlur(1.2))
    tile = Image.new('L', wall.size)
    for x in range(0, wall.width, crease.width):
        for y in range(0, wall.height, crease.height):
            tile.paste(crease, (x, y))
    fold = np.asarray(tile, dtype=np.float32)
    fold = 1 + (fold - fold.mean()) / 255 * 0.5
    pixels = np.asarray(wall, dtype=np.float32) * fold[..., None]
    pixels = pixels * (1 - FADE) + np.array(GROUND, dtype=np.float32) * FADE
    return Image.fromarray(np.clip(pixels, 0, 255).astype('uint8'))


# The wide wall, for a window that is broader than it is high. The middle is left to newsprint, because the CV covers it.
def wide():
    wall = Image.new('RGB', (2400, 1500), NEWSPRINT)
    paste(wall, newspaper((1500, 1240), 'HONG KONG', 210, 7), (1180, 700), 2.2)
    paste(wall, newspaper((900, 700), '軟件開發', 190, 5, chinese=True, paper=PALE), (1560, 1180), -4)
    paste(wall, newspaper((1000, 620), 'MERZ', 260, 4), (760, 240), -3)
    paste(wall, squared((760, 900)), (230, 1130), 7)
    paste(wall, poster((640, 760), '達', face('serifhk.ttf', 760, 900), KRAFT, INK, (-40, 0)), (150, 380), -6)
    paste(wall, printed(Image.new('RGB', (660, 640), PALE), 'duchamp', (10, -40), 700, 0.72), (330, 1240), -4)
    paste(wall, poster((330, 900), 'A', face('unbounded.ttf', 720, 900), SLATE, NEWSPRINT, (-60, 40)), (590, 1180), 5)
    paste(wall, newspaper((560, 520), None, 0, 3), (560, 640), 11)
    paste(wall, poster((700, 560), '達', face('serifhk.ttf', 660, 900), NEWSPRINT, INK, (90, 10)), (2240, 250), 7)
    paste(wall, printed(Image.new('RGB', (640, 860), GREEN), 'hausmann', (-30, 10), 760, 0.76), (2170, 800), -5)
    paste(wall, squared((520, 430), BLUE, (168, 178, 178)), (1890, 560), 12)
    paste(wall, poster((900, 330), 'DADA', face('unbounded.ttf', 300, 900), SLATE, PALE), (2100, 1350), 4)
    paste(wall, newspaper((430, 640), '號外', 150, 2, chinese=True), (1850, 1080), -9)
    return age(wall)


# The tall wall, for a phone held upright.
def tall():
    wall = Image.new('RGB', (1100, 1900), NEWSPRINT)
    paste(wall, newspaper((1000, 900), 'HONG KONG', 150, 4), (560, 420), 2)
    paste(wall, newspaper((820, 760), '軟件開發', 170, 4, chinese=True, paper=PALE), (640, 1320), -4)
    paste(wall, poster((520, 620), '達', face('serifhk.ttf', 620, 900), KRAFT, INK), (130, 330), -7)
    paste(wall, poster((520, 460), '達', face('serifhk.ttf', 520, 900), NEWSPRINT, INK), (980, 700), 8)
    paste(wall, squared((620, 640)), (190, 1050), 6)
    paste(wall, printed(Image.new('RGB', (560, 620), PALE), 'duchamp', (-40, -20), 660, 0.72), (230, 1560), -6)
    paste(wall, poster((760, 270), 'DADA', face('unbounded.ttf', 250, 900), SLATE, PALE), (760, 1780), 5)
    paste(wall, printed(Image.new('RGB', (420, 600), GREEN), 'hausmann', (-90, 0), 620, 0.76), (960, 1230), 5)
    return age(wall)


# One sheet of newsprint, very faint, for the fields that carry large type.
def newsprint():
    sheet = newspaper((1650, 1500), None, 0, 8, paper=NEWSPRINT)
    pixels = np.asarray(sheet, dtype=np.float32) * 0.2 + np.array(NEWSPRINT, dtype=np.float32) * 0.8
    return Image.fromarray(pixels.astype('uint8'))


OUT.mkdir(parents=True, exist_ok=True)
for name, make in (('wide', wide), ('tall', tall), ('columns', newsprint)):
    if len(sys.argv) > 4 and name not in sys.argv[4:]:
        continue
    wall = make()
    wall.resize((round(wall.width * 0.84), round(wall.height * 0.84)), Image.LANCZOS).save(OUT / f'{name}.webp', quality=46, method=6)
    print(name, wall.size, (OUT / f'{name}.webp').stat().st_size // 1024, 'kB')
