# Builds the site's headline face from Noto Serif Display (SIL Open Font License 1.1). Two things in the design are changed:
# the lower-case a now draws the family's own single-storey alpha, which the original keeps for phonetic writing, and the
# hyphen and dashes, hairlines that vanish in a small headline, are drawn heavier.
# Usage: python build_title_font.py <NotoSerifDisplay[wdth,wght].ttf> <output.woff2>   (needs fonttools and brotli)
# Source: https://github.com/google/fonts/tree/main/ofl/notoserifdisplay   Licence: licences/noto-serif-display.txt
import sys
from io import BytesIO
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

# Weights and widths the headlines use, so nothing else is downloaded.
WEIGHTS = (700, 900)
WIDTHS = (62.5, 80)
# Latin with its accents, the punctuation and signs of both languages' headlines, and Cyrillic for the poster words.
CHARACTERS = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2009, 0x2010, 0x2011, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x202F, 0x2032, 0x20AC, 0x2116, 0x2122, 0x2212, *range(0x400, 0x460)]

# How much is added above and below each stroke, in thousandths of the type size.
HEAVIER = {'hyphen': 24, 'endash': 11, 'emdash': 11}

source = TTFont(sys.argv[1])
for name, extra in HEAVIER.items():
    stroke = source['glyf'][name]
    middle = sum(y for _, y in stroke.coordinates) / len(stroke.coordinates)
    for index, (x, y) in enumerate(stroke.coordinates):
        stroke.coordinates[index] = (x, y + (extra if y > middle else -extra))
    stroke.recalcBounds(source['glyf'])

font = instancer.instantiateVariableFont(source, {'wght': WEIGHTS, 'wdth': WIDTHS})
for table in font['cmap'].tables:
    if table.isUnicode() and 0x61 in table.cmap:
        table.cmap[0x61] = 'uni0251'
# Accented letters are built from a plain a and a mark, so they are pointed at the same drawing.
glyphs = font['glyf']
for name in font.getGlyphOrder():
    glyph = glyphs[name]
    if glyph.isComposite() and name[0] == 'a' and not name.startswith('ae') and '.' not in name:
        for part in glyph.components:
            if part.glyphName == 'a':
                part.glyphName = 'uni0251'

# Written out and read back, so the subsetter starts from a finished font.
draft = BytesIO()
font.save(draft)
draft.seek(0)
font = TTFont(draft)

options = subset.Options()
options.flavor = 'woff2'
options.layout_features = ['kern', 'mark', 'mkmk', 'ccmp', 'locl', 'liga', 'lnum', 'pnum', 'tnum', 'case']
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.notdef_outline = True
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=CHARACTERS)
subsetter.subset(font)
for record in font['name'].names:
    if record.nameID in (1, 4, 6, 16):
        record.string = 'MerzDisplay' if record.nameID == 6 else 'Merz Display'
subset.save_font(font, sys.argv[2], options)
