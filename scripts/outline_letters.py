# Draws the lettering that SVG art needs without putting any text into the page.
#
# Text inside an SVG is still text: search engines and assistants read the newspaper's nameplate, printed twice and in painter's
# order, as "MERZMREZ". So the letters are turned into outlines here, once, and the component draws those.
#
#     python scripts/outline_letters.py      needs fonttools and brotli
#
# It reads the headline face in src/fonts and writes src/lib/outlines.ts.
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
NAME = 'MERZ'


# One line of lettering as path data: `x` is its middle, `y` its baseline, and `width`, if given, the room each line must fill.
def outline(font, text, x, y, size, width=None):
    units = font['head'].unitsPerEm
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    advance = sum(glyphs[cmap[ord(char)]].width for char in text) * size / units
    stretch = width / advance if width else 1
    pen = SVGPathPen(glyphs, ntos=lambda value: f'{value:.1f}'.rstrip('0').rstrip('.'))
    left = x - advance * stretch / 2
    for char in text:
        glyph = glyphs[cmap[ord(char)]]
        glyph.draw(TransformPen(pen, (size / units * stretch, 0, 0, -size / units, left, y)))
        left += glyph.width * size / units * stretch
    return pen.getCommands()


title = instantiateVariableFont(TTFont(ROOT / 'src/fonts/merz-display.woff2'), {'wght': 900, 'wdth': 62.5})
# The nameplate's box is 800 by 190: four cells of 180 between margins of 40, each letter stretched to fill 170 of its cell.
cell = 720 / len(NAME)
nameplate = [
    {'letter': letter, 'x': 40 + cell * (place + 0.5), 'd': outline(title, letter, 40 + cell * (place + 0.5), 154, 176, cell - 10)}
    for place, letter in enumerate(NAME)
]
tags = [outline(title, str(number), 0, 7, 21) for number in range(1, 5)]

lines = [
    '// Made by scripts/outline_letters.py; change the script, not this file. Lettering that is drawn and never written, so the',
    '// page keeps no loose letters in its text.',
    '',
    '// The nameplate of the newspaper, letter by letter: `x` is the middle of each letter in a box of 800 by 190.',
    'export const NAMEPLATE: { letter: string; x: number; d: string }[] = [',
    *[f"  {{ letter: '{item['letter']}', x: {item['x']:g}, d: '{item['d']}' }}," for item in nameplate],
    '];',
    '',
    '// The numerals on the tags of the hanging objects, each centred on nought.',
    'export const TAG_NUMBERS: string[] = [',
    *[f"  '{tag}'," for tag in tags],
    '];',
    '',
]
(ROOT / 'src/lib/outlines.ts').write_text('\n'.join(lines), encoding='utf-8', newline='\n')
print([len(item['d']) for item in nameplate], [len(tag) for tag in tags])
