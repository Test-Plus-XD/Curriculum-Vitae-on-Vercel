# Cuts objects out of museum pictures and prints them the way the site prints its 3D readymades.
#
#     python scripts/print_cuts.py <pictures folder> [name ...]      needs numpy, Pillow and opencv-python-headless
#
# The pictures are public domain or CC0 and are not kept in the repository; public/images/cuts/CREDITS.txt lists each one with the
# address of its page. Four are photographs of the site's own CC0 models on nothing, in the folder `render`. Every cut is a two-colour
# halftone: a 45° black screen, a 15° red one a little out of register, a paper margin that follows the outline the way scissors
# would, and a slipped red plate for a shadow. It is the coarse look of src/components/readymade/print.ts, worked out in numpy. Writes
# public/images/cuts/<name>.webp, and prints the cut's line for src/lib/cuts.ts and its outline for src/lib/emblems.ts.
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from shrink_prints import pack

Image.MAX_IMAGE_PIXELS = None
SOURCE = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/images/cuts'
PAPER, BORDER, INK, RED = ((246, 239, 226), (251, 247, 238), (23, 18, 15), (200, 35, 26))
# Image pixels to one CSS pixel at the size a cut is meant to be seen.
SCALE = 2


# Smooth value noise over the whole picture, from 0 to 1, with one random value every `size` pixels.
def noise(shape, size, seed):
    rows, columns = int(shape[0] / size) + 3, int(shape[1] / size) + 3
    grid = np.random.default_rng(seed).random((rows, columns)).astype(np.float32)
    y, x = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32) / size
    row, column = y.astype(int), x.astype(int)
    v, u = y - row, x - column
    v, u = v * v * (3 - 2 * v), u * u * (3 - 2 * u)
    top = grid[row, column] * (1 - u) + grid[row, column + 1] * u
    bottom = grid[row + 1, column] * (1 - u) + grid[row + 1, column + 1] * u
    return top * (1 - v) + bottom * v


# The usual soft step between two edges; it also runs backwards when the first edge is the larger.
def step(low, high, value):
    share = np.clip((value - low) / (high - low), 0, 1)
    return share * share * (3 - 2 * share)


# One halftone screen: the dots of a rotated grid, sized by the amount of ink (0 leaves the paper bare, 1 prints solid).
def screen(shape, cell, degrees, amount, shift=(0, 0)):
    y, x = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32)
    x, y = x + shift[0], y + shift[1]
    angle = np.radians(degrees)
    across, down = (x * np.cos(angle) + y * np.sin(angle)) / cell, (y * np.cos(angle) - x * np.sin(angle)) / cell
    distance = np.hypot(across - np.floor(across) - 0.5, down - np.floor(down) - 0.5)
    radius, soft = np.sqrt(np.clip(amount, 0, 1)) * 0.7071, 0.75 / cell
    return (1 - step(radius - soft, radius + soft, distance)) * (amount > 1e-4)


# Fills a polygon, given in the picture's own pixels, as a mask.
def polygon(shape, points):
    mask = np.zeros(shape[:2], np.uint8)
    cv2.fillPoly(mask, [np.array(points, np.int32)], 255)
    return mask


# Keeps the pieces of a mask that are at least `share` of the largest one, so specks, initials and dust fall away.
def main_pieces(mask, share=0.02):
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    if count < 2:
        return mask
    areas = stats[1:, cv2.CC_STAT_AREA]
    keep = [index + 1 for index, area in enumerate(areas) if area >= areas.max() * share]
    return np.where(np.isin(labels, keep), 255, 0).astype(np.uint8)


# Closes gaps narrower than `size` pixels in a mask.
def close(mask, size):
    return cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size)))


# Fills every hole in a mask that does not reach the edge of the picture.
def fill(mask):
    framed = cv2.copyMakeBorder(mask, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0)
    outside = framed.copy()
    cv2.floodFill(outside, None, (0, 0), 255)
    return (framed | cv2.bitwise_not(outside))[1:-1, 1:-1]


# How colourful each pixel is, 0 to 255, which tells copper from its own grey shadow.
def colourfulness(picture):
    return (picture.max(axis=2).astype(int) - picture.min(axis=2)).astype(np.int32)


# How far each pixel is from one flat colour.
def distance_from(picture, colour):
    return np.linalg.norm(picture.astype(np.float32) - np.array(colour, np.float32), axis=2)


# The left side of a finished cut as a CSS polygon, in whole per cent, so that text set to the left of it can run round it.
def contour(alpha):
    height, width = alpha.shape
    rows = [np.nonzero(alpha[round(row * height / 40):round((row + 1) * height / 40)].max(axis=0) > 60)[0] for row in range(40)]
    points = [[seen[0] * 100 / width, (row + 0.5) * 2.5] for row, seen in enumerate(rows) if len(seen)]
    points = [[points[0][0], 0], *points, [points[-1][0], 100]]
    kept = cv2.approxPolyDP(np.array(points, np.float32).reshape(-1, 1, 2), 1.6, False).reshape(-1, 2)
    return 'polygon(' + ', '.join(f'{round(float(x))}% {round(float(y))}%' for x, y in kept) + ', 100% 100%, 100% 0%)'


# Prints a cut-out. `red` says where the second colour may print, `tone` sets the darkest and lightest values and the bend between
# them, and `width` is the finished width of the object itself in pixels; the margin and the shadow are added around it. Parts that
# move against each other pass the whole object as `frame`, and are then all printed on sheets of one size.
def print_cut(name, picture, mask, width, cell=3.2, margin=5, shadow=(6, 7), strength=0.6, tone=(0.06, 0.94, 1.1), red=None, seed=7, smooth=9, frame=None):
    ys, xs = np.nonzero(mask if frame is None else frame)
    left, right, top, bottom = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    size = (width, round((bottom - top) * width / (right - left)))
    pad = int((margin * 1.6 + max(shadow)) * SCALE) + 4
    resize = lambda part: cv2.copyMakeBorder(cv2.resize(part[top:bottom, left:right], size, interpolation=cv2.INTER_AREA), pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
    colour, inside = resize(picture).astype(np.float32) / 255, resize(mask).astype(np.float32) / 255
    shape = inside.shape
    luminance = colour @ np.array([0.299, 0.587, 0.114], np.float32)
    seen = luminance[inside > 0.5]
    dark, light = np.percentile(seen, 1.5), np.percentile(seen, 98.5)
    value = np.clip((luminance - dark) / (light - dark), 0, 1)
    value = np.clip((value - tone[0]) / (tone[1] - tone[0]), 0, 1) ** tone[2]
    ink = 1 - value
    second = resize(red).astype(np.float32) / 255 if red is not None else np.zeros(shape, np.float32)

    # The scissors wander: the margin swells and narrows along the outline, and does not follow every hair.
    outline = close((inside > 0.45).astype(np.uint8) * 255, smooth * SCALE | 1) if smooth else (inside > 0.45).astype(np.uint8) * 255
    away = cv2.distanceTransform(cv2.bitwise_not(outline), cv2.DIST_L2, 5)
    wander = noise(shape, 22 * SCALE, seed) * 0.62 + noise(shape, 7 * SCALE, seed + 1) * 0.22
    reach = margin * (0.62 + wander) * SCALE
    paper = step(reach + 0.8, reach - 0.8, away)
    moved = np.float32([[1, 0, shadow[0] * SCALE], [0, 1, shadow[1] * SCALE]])
    under = cv2.warpAffine(step(reach * 1.2 + 0.8, reach * 1.2 - 0.8, away), moved, (shape[1], shape[0]))

    dots = cell * SCALE
    plate = np.ones((*shape, 3), np.float32) * np.array(PAPER) / 255
    lay = lambda base, tint, amount: base * (1 - amount[..., None]) + np.array(tint) / 255 * amount[..., None]
    plate = lay(plate, RED, screen(shape, dots, 15, second * (0.62 + 0.38 * ink), (1.8, -1.2)) * 0.95)
    plate = lay(plate, INK, screen(shape, dots, 45, ink * (1 - second * 0.62)))
    plate = lay(plate, INK, step(0.1, 0.02, value) * (1 - second * 0.7))
    plate *= (1 - noise(shape, 1.1 * SCALE, seed + 2) * 0.05)[..., None]
    border = np.ones((*shape, 3), np.float32) * np.array(BORDER) / 255 * (1 - noise(shape, 1.4 * SCALE, seed + 3) * 0.05)[..., None]

    shade = screen(shape, dots, 15, under * strength, (4, 2))
    opaque = step(0.3, 0.7, inside)
    # Straight alpha: the subject lies over the margin, and the margin over the slipped red plate.
    alpha = np.maximum(paper, shade * (1 - paper))
    tint = np.where((paper > 0.02)[..., None], border, np.array(RED) / 255)
    tint = tint * (1 - opaque[..., None]) + plate * opaque[..., None]
    alpha = np.maximum(alpha, opaque)
    image = np.dstack([np.clip(tint, 0, 1), alpha])
    image = Image.fromarray((image * 255 + 0.5).astype(np.uint8), 'RGBA')
    if frame is None:
        image = image.crop(image.getbbox())
    path = OUT / f'{name}.webp'
    path.write_bytes(pack(image))
    print(f"  {name}: {{ file: 'cuts/{name}.webp', width: {image.size[0]}, height: {image.size[1]} }},  // {path.stat().st_size / 1000:.0f} kB\n    contour: '{contour(np.array(image)[..., 3])}',")
    # Where a point of the source picture lands on the finished sheet, as shares of its width and height.
    return lambda x, y: ((pad + (x - left) * width / (right - left)) / image.size[0], (pad + (y - top) * width / (right - left)) / image.size[1])


# Reads one of the source pictures, optionally only a part of it.
def load(name, box=None):
    image = Image.open(next((SOURCE / name).glob(f'{name}.*'))).convert('RGB')
    return np.array(image.crop(box) if box else image)


# A toy horse on rockers: reddish wood on flat beige paper, with a brushed grey tail. The strokes of the tail that show between the
# hind legs are left out, because cut loose from it they read as a mistake.
def horse(width=1180, name='horse', **options):
    picture = load('horse-hobby-nga')
    paper = np.median(picture[200:400, 200:900].reshape(-1, 3), axis=0)
    mask = ((distance_from(picture, paper) > 58) * 255).astype(np.uint8)
    mask[:340] = 0
    mask[:, 3830:] = 0
    mask[2120:2320, 3340:3560] = 0
    mask[polygon(picture.shape, [(2380, 1400), (2690, 1400), (2752, 1500), (2790, 1620), (2790, 1700), (2760, 1880), (2380, 1880)]) > 0] = 0
    mask = main_pieces(close(mask, 15), 0.01)
    saddle = polygon(picture.shape, [(1700, 930), (1790, 1000), (2060, 990), (2150, 900), (2260, 840), (2240, 960), (2120, 1080), (1760, 1090), (1690, 1000)])
    print_cut(name, picture, mask, width, red=cv2.GaussianBlur(saddle, (0, 0), 6), tone=(0.0, 0.92, 0.92), smooth=11, **options)


### The emblems of the case studies: one object to a project, printed as large as a poster and on a coarse screen.
EMBLEM = dict(cell=3.6, margin=8, shadow=(10, 12))
# Turns a picture and its masks to face the other way.
mirror = lambda part: np.ascontiguousarray(part[:, ::-1])


# A toy horse on wheels, in watercolour on beige paper: the picture and its mask. The pale tail and legs are nearly the colour of the paper.
def wheels():
    picture = load('horse-wheels-nga')
    paper = np.median(picture[300:500, 400:1200].reshape(-1, 3), axis=0)
    mask = ((cv2.GaussianBlur(distance_from(picture, paper), (0, 0), 3) > 24) * 255).astype(np.uint8)
    mask[:330] = mask[3330:] = 0
    mask[:, :330] = mask[:, 2790:] = 0
    return picture, main_pieces(close(mask, 25), 0.05)


# The toy horse whole, facing the text.
def toy():
    picture, mask = wheels()
    red = ((picture[..., 0].astype(int) - picture[..., 1] > 78) * 255).astype(np.uint8)
    print_cut('toy', mirror(picture), mirror(mask), 860, red=mirror(cv2.GaussianBlur(red, (0, 0), 5)), tone=(0.0, 0.95, 0.95), smooth=9, **EMBLEM)


# A chess knight, pasted up from two pictures: the head and neck of the toy horse on the plinth of the marble bust, which prints red.
def knight():
    picture, mask = wheels()
    neck = polygon(picture.shape, [(1500, 330), (2700, 330), (2700, 1240), (2266, 1300), (2190, 1352), (2100, 1384), (2010, 1396), (1920, 1392), (1830, 1372), (1764, 1330), (1722, 1270), (1722, 1100), (1500, 1100)])
    ys, xs = np.nonzero(mask & neck)
    box = slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)
    size = (round((xs.max() + 1 - xs.min()) * 0.72), round((ys.max() + 1 - ys.min()) * 0.72))
    head, outline = (cv2.resize(mirror(part[box]), size, interpolation=cv2.INTER_AREA) for part in (picture, mask & neck))
    marble = np.array(Image.open(SOURCE / 'render/bust.png').convert('RGBA'))[1206:1410, 470:960]
    foot = main_pieces(((marble[..., 3] > 128) * 255).astype(np.uint8), 0.2)
    sheet, whole, red = np.zeros((size[1] + 200, max(size[0], 490) + 80, 3), np.uint8), np.zeros((size[1] + 200, max(size[0], 490) + 80), np.uint8), np.zeros((size[1] + 200, max(size[0], 490) + 80), np.uint8)
    # The neck stands on the middle of the plinth.
    base_x = np.nonzero(outline[-60])[0].mean() - np.nonzero(foot[30])[0].mean()
    left, right = max(0, round(-base_x)), max(0, round(base_x))
    for part, seen, x, y, ink in ((marble[..., :3], foot, right, size[1] - 26, True), (head, outline, left, 0, False)):
        height, width = min(part.shape[0], sheet.shape[0] - y), min(part.shape[1], sheet.shape[1] - x)
        inside = seen[:height, :width] > 128
        sheet[y:y + height, x:x + width][inside] = part[:height, :width][inside]
        whole[y:y + height, x:x + width][inside] = 255
        red[y:y + height, x:x + width][inside] = 255 if ink else 0
    print_cut('knight', sheet, whole, 800, red=red, tone=(0.0, 0.92, 0.95), smooth=7, **EMBLEM)


# A toy locomotive, painted red.
def locomotive():
    picture = load('locomotive', (420, 520, 3480, 2380))
    paper = np.median(picture[60:260, 1500:2100].reshape(-1, 3), axis=0)
    mask = main_pieces(close(((cv2.GaussianBlur(distance_from(picture, paper), (0, 0), 3) > 62) * 255).astype(np.uint8), 27), 0.05)
    red = ((picture[..., 0].astype(int) - np.maximum(picture[..., 1], picture[..., 2]) > 52) * 255).astype(np.uint8)
    print_cut('locomotive', picture, mask, 1180, red=cv2.GaussianBlur(red, (0, 0), 4), tone=(0.0, 0.9, 0.72), smooth=7, **EMBLEM)


# A cup of 1934 with an orange rim and ear, without the grey of its shadow.
def cup():
    picture = load('cup', (330, 560, 2200, 1540))
    glaze = cv2.GaussianBlur(colourfulness(picture).astype(np.float32), (0, 0), 3)
    mask = main_pieces(fill(close(((glaze > 20) * 255).astype(np.uint8), 41)), 0.2)
    print_cut('cup', picture, mask, 1100, red=cv2.GaussianBlur(((glaze > 84) * 255).astype(np.uint8), (0, 0), 5), tone=(0.0, 0.92, 0.9), smooth=5, **EMBLEM)


# An emperor penguin by Joseph Wolf, traced out of the company it keeps. The orange of its cheek and bill prints red.
def penguin():
    picture = load('penguin')
    outline = [(91, 321), (100, 312), (130, 304), (170, 302), (205, 302), (228, 300), (240, 290), (255, 281), (275, 275), (297, 272), (320, 274), (345, 279), (370, 288), (395, 298), (410, 308), (425, 322),
               (438, 340), (448, 358), (456, 375), (470, 390), (490, 402), (510, 416), (530, 426), (560, 432), (600, 436), (640, 443), (680, 452), (710, 462), (740, 477), (770, 496), (800, 520), (830, 548),
               (865, 588), (900, 628), (930, 665), (955, 700), (975, 735), (992, 768), (1003, 800), (1010, 832), (1016, 860), (1022, 900), (1028, 950), (1034, 1000), (1039, 1050), (1043, 1100), (1047, 1150),
               (1049, 1190), (1052, 1212), (1062, 1228), (1080, 1248), (1100, 1266), (1118, 1284), (1132, 1293), (1118, 1296), (1131, 1306), (1126, 1312), (1105, 1313), (1085, 1308), (1060, 1303), (1040, 1300),
               (1020, 1284), (1000, 1266), (985, 1245), (975, 1222), (965, 1205), (950, 1200), (935, 1202), (915, 1213), (895, 1212), (870, 1217), (855, 1224), (848, 1236), (830, 1238), (808, 1243), (790, 1248),
               (760, 1252), (735, 1250), (722, 1248), (705, 1258), (680, 1265), (655, 1272), (634, 1277), (638, 1268), (650, 1262), (640, 1248), (615, 1243), (597, 1243), (600, 1238), (615, 1232), (648, 1228),
               (630, 1214), (638, 1210), (655, 1215), (680, 1213), (705, 1208), (718, 1201), (733, 1198), (734, 1160), (734, 1120), (731, 1080), (727, 1050), (718, 1025), (710, 1000), (695, 965), (675, 935),
               (652, 905), (625, 872), (600, 840), (580, 810), (560, 782), (535, 750), (505, 716), (470, 690), (445, 664), (428, 640), (412, 618), (400, 597), (390, 570), (378, 545), (362, 518), (345, 495),
               (325, 476), (305, 462), (290, 446), (270, 420), (250, 397), (232, 372), (212, 354), (195, 344), (165, 333), (130, 326), (100, 323)]
    red = ((picture[..., 0].astype(int) - picture[..., 2] > 128) * 255).astype(np.uint8) & polygon(picture.shape, [(120, 300), (400, 300), (400, 460), (300, 460), (180, 345)])
    print_cut('penguin', picture, polygon(picture.shape, outline), 940, red=cv2.GaussianBlur(red, (0, 0), 2), tone=(0.02, 0.8, 0.9), smooth=3, **EMBLEM)


# A bird that may be a pigeon, drawn in colour, without the shadow it stands on. Its feet print red.
def pigeon():
    picture = load('bird')
    paper = np.median(picture[300:900, 3000:5000].reshape(-1, 3), axis=0)
    mask = ((cv2.GaussianBlur(distance_from(picture, paper), (0, 0), 4) > 46) * 255).astype(np.uint8)
    mask[:150] = mask[4150:] = 0
    mask[:, :1100] = mask[:, 5750:] = 0
    mask[3330:, :2530] = 0
    mask = main_pieces(fill(close(mask, 31)), 0.05)
    red = ((picture[..., 0].astype(int) - np.maximum(picture[..., 1], picture[..., 2]) > 55) * 255).astype(np.uint8)
    print_cut('pigeon', picture, mask, 1060, red=cv2.GaussianBlur(red, (0, 0), 7), tone=(0.02, 0.86, 0.8), smooth=7, **EMBLEM)


# The most finished ear of a sheet of ten, with the hair about it: the open strokes are closed to one shape, inside a rough outline that
# keeps its neighbours out.
def ear():
    picture = load('ears', (4134, 205, 5980, 2380))
    strokes = ((cv2.GaussianBlur(picture.min(axis=2).astype(np.float32), (0, 0), 2) < 128) * 255).astype(np.uint8)
    rough = [(80, 62), (140, 30), (200, 24), (262, 14), (330, 36), (396, 14), (436, 60), (458, 140), (458, 214), (424, 240), (412, 292), (386, 330), (382, 440), (392, 484), (346, 506), (300, 520), (230, 528),
             (168, 512), (108, 474), (58, 424), (26, 372), (14, 300), (34, 200), (40, 120), (56, 84)]
    mask = main_pieces(fill(close(strokes, 71)), 0.2) & polygon(picture.shape, [(round(x * 3.767), round(y * 3.767)) for x, y in rough])
    print_cut('ear', picture, main_pieces(mask, 0.2), 780, tone=(0.12, 0.82, 1.0), smooth=9, **{**EMBLEM, 'cell': 3})


# One of the site's own models, photographed on nothing by a renderer.
def model(name, width, red=None, **options):
    image = np.array(Image.open(SOURCE / 'render' / f'{name}.png').convert('RGBA'))
    print_cut(name, image[..., :3], main_pieces(((image[..., 3] > 128) * 255).astype(np.uint8), 0.02), width, red=red, **{**EMBLEM, 'smooth': 5, **options})


# The wooden spoon.
def spoon():
    model('spoon', 1000, tone=(0.0, 0.95, 0.85))


# Spectacles that see the same card twice: a figure from the site's own headline face in each lens.
def spectacles():
    image = np.array(Image.open(SOURCE / 'render/spectacles.png').convert('RGBA'))
    frame = ((image[..., 3] > 150) * 255).astype(np.uint8)
    whole = main_pieces(fill(close(((image[..., 3] > 12) * 255).astype(np.uint8), 9)), 0.02)
    picture = np.where(frame[..., None] > 0, image[..., :3], 246).astype(np.uint8)
    lenses = main_pieces(cv2.erode(whole & cv2.bitwise_not(frame), np.ones((9, 9), np.uint8)), 0.3)
    figures = Image.new('L', whole.shape[::-1], 0)
    count, _, stats, middles = cv2.connectedComponentsWithStats(lenses, connectivity=8)
    for index in range(1, count):
        size = round(stats[index, cv2.CC_STAT_HEIGHT] * 0.92)
        ImageDraw.Draw(figures).text(tuple(middles[index]), '7', fill=255, font=ImageFont.truetype(str(ROOT / 'src/fonts/merz-display.woff2'), size), anchor='mm')
    red = np.array(figures)
    picture[red > 128] = (150, 30, 24)
    print_cut('spectacles', picture, whole, 1180, red=red, tone=(0.0, 0.95, 0.9), smooth=5, **EMBLEM)


# The telephone wall clock, which is red.
def clock():
    image = np.array(Image.open(SOURCE / 'render/clock.png').convert('RGB')).astype(int)
    red = ((image[..., 0] - np.maximum(image[..., 1], image[..., 2]) > 50) * 255).astype(np.uint8)
    model('clock', 700, red=cv2.GaussianBlur(red, (0, 0), 2), tone=(0.0, 0.9, 0.9))


# The marble bust, with a strip of red across its eyes: whoever weighs right and wrong should not look who is asking.
def bust():
    strip = polygon((1500, 1500), [(380, 352), (930, 296), (944, 440), (386, 500)])
    model('bust', 520, red=strip, tone=(0.02, 0.92, 1.25))


# Copper scissors on a grey ground, without their shadow.
def copper():
    picture = load('scissors', (1500, 1700, 3700, 3100))
    metal = cv2.GaussianBlur(colourfulness(picture).astype(np.float32), (0, 0), 3) > 26
    return picture, main_pieces(close((metal * 255).astype(np.uint8), 9), 0.05)


# The scissors in two halves, printed on sheets of one size, so that they can open and close about the rivet.
def blades(width=1040):
    picture, metal = copper()
    upper = polygon(picture.shape, [(142, 1172), (160, 1140), (200, 1126), (300, 1099), (500, 1053), (700, 1013), (900, 973), (980, 966), (1592, 944), (1606, 960), (1622, 930), (1700, 875), (1800, 848),
                                    (1850, 845), (1950, 862), (2055, 922), (2110, 1000), (2105, 1066), (2056, 1130), (1962, 1175), (1850, 1190), (1738, 1175), (1645, 1128), (1600, 1096), (1500, 1094),
                                    (1040, 1090), (900, 1093), (800, 1103), (735, 1114), (500, 1153), (300, 1176), (165, 1192)]) & metal
    lower = main_pieces(metal & cv2.bitwise_not(cv2.dilate(upper, np.ones((7, 7), np.uint8))), 0.05)
    # What the upper blade hides of the lower one, so that nothing is missing when they open.
    lower |= polygon(picture.shape, [(975, 990), (1125, 990), (1030, 1095), (760, 1120)])
    tone = (0.02, 0.9, 0.9)
    print_cut('blade-lower', picture, lower, width, tone=tone, smooth=0, frame=metal)
    place = print_cut('blade-upper', picture, upper, width, tone=tone, smooth=0, frame=metal, shadow=(5, 7))
    print('rivet at', *(f'{share:.2%}' for share in place(993, 1010)))


# An eye miniature, lifted out of the brooch it is set in.
def eye():
    picture = load('eye')
    mask = np.zeros(picture.shape[:2], np.uint8)
    cv2.ellipse(mask, (1640, 1498), (560, 560), 0, 0, 360, 255, -1)
    print_cut('eye', picture, mask, 900, tone=(0.06, 0.8, 0.8), smooth=0, **EMBLEM)


# A portable typewriter, traced out of its case, with the maker's name inked over.
def typewriter():
    picture = load('typewriter', (100, 2300, 3400, 5100)).copy()
    scale = lambda points: [(round(x * 3.3), round(y * 3.3)) for x, y in points]
    for cover in ([(698, 260), (838, 260), (838, 303), (720, 303)], [(158, 240), (244, 240), (246, 292), (156, 292)]):
        cv2.fillPoly(picture, [np.array(scale(cover), np.int32)], (22, 22, 24))
    machine = [(166, 58), (184, 50), (200, 60), (206, 96), (430, 98), (470, 98), (505, 98), (512, 80), (532, 80), (548, 98), (752, 98), (760, 64), (790, 62), (780, 76), (782, 96), (818, 92), (822, 152),
               (800, 160), (796, 172), (850, 300), (856, 330), (856, 420), (866, 520), (897, 592), (898, 660), (884, 688), (850, 698), (150, 698), (112, 684), (100, 655), (100, 604), (126, 520), (134, 420), (134, 330),
               (130, 306), (184, 150), (168, 184), (150, 182), (150, 104)]
    print_cut('typewriter', picture, polygon(picture.shape, scale(machine)), 1080, tone=(0.02, 0.66, 0.66), smooth=5, **EMBLEM)


# A carp in chalk, on pale paper inside a ruled frame.
def fish():
    picture = load('fish', (380, 500, 6260, 3180))
    paper = np.median(picture[60:200, 200:1600].reshape(-1, 3), axis=0)
    mask = ((cv2.GaussianBlur(distance_from(picture, paper), (0, 0), 7) > 26) * 255).astype(np.uint8)
    mask = main_pieces(fill(close(mask, 61)), 0.2)
    print_cut('fish', picture, mask, 1340, tone=(0.0, 0.8, 0.95), smooth=5, **EMBLEM)


# An engraved hand with a cuff that points up, turned round to point down at the CV sheet.
def hand():
    image = Image.open(SOURCE / 'pointing-hand/pointing-hand.png').convert('RGBA')
    flat = Image.new('RGBA', image.size, (246, 239, 226, 255))
    flat.alpha_composite(image)
    around = lambda part: np.ascontiguousarray(part[::-1, ::-1])
    mask = main_pieces(fill(close(((np.array(image)[..., 3] > 90) * 255).astype(np.uint8), 9)), 0.05)
    print_cut('hand-down', around(np.array(flat.convert('RGB'))), around(mask), 1040, cell=3, margin=8, shadow=(10, 12), tone=(0.2, 0.75, 1.0), smooth=3)


CUTS = {part.__name__: part for part in (horse, toy, knight, locomotive, cup, penguin, pigeon, ear, spoon, spectacles, clock, bust, blades, eye, typewriter, fish, hand)}

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for wanted in sys.argv[2:] or CUTS:
        CUTS[wanted]()
