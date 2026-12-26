# Cuts the site's text faces down to the characters that the site uses.
#
#     python src/fonts/build_site_fonts.py <folder with the original fonts>      needs fonttools and brotli
#
# Google serves a Chinese face in about a hundred slices. A page of ordinary Chinese needs twenty of them, most of what is in them is
# never shown, and their declarations alone outweigh the rest of the style sheet. Here every face becomes one or two small files.
# Originals that are missing from the folder are fetched from https://github.com/google/fonts first, about 40 MB in all.
# Writes the .woff2 files beside this script, and han.css, which says which characters each Chinese file holds. Run it again when
# the test of the fonts reports a character that they lack; until then a system font stands in for it. All of them are under the SIL Open
# Font License 1.1; the licences folder holds each one's text.
import re
import sys
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = Path(__file__).resolve().parent
SOURCES = HERE.parent
LIBRARY = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'
ORIGINALS = {
    'Iansui-Regular.ttf': 'iansui/Iansui-Regular.ttf',
    'NotoSerifHK[wght].ttf': 'notoserifhk/NotoSerifHK%5Bwght%5D.ttf',
    'LINESeedJP-Regular.ttf': 'lineseedjp/LINESeedJP-Regular.ttf',
    'LINESeedJP-Bold.ttf': 'lineseedjp/LINESeedJP-Bold.ttf',
    'NotoSerifDisplay-Italic[wdth,wght].ttf': 'notoserifdisplay/NotoSerifDisplay-Italic%5Bwdth%2Cwght%5D.ttf',
}
# Where Chinese begins: radicals, punctuation, ideographs and full-width forms.
CHINESE = 0x2E80
# Latin with its accents, and the punctuation of a careful typesetter.
LATIN = {*range(0x20, 0x7F), *range(0xA0, 0x100), *range(0x2009, 0x200B), *range(0x2010, 0x2028), *range(0x202F, 0x2034), 0x20AC, 0x2116, 0x2122, 0x2212}
# One string in the sources, in either kind of quotation mark, and a pair of the same words in English and in Chinese.
STRING = r"(?:'(?:[^'\\\n]|\\.)*'|\"(?:[^\"\\\n]|\\.)*\")"
PAIR = re.compile(rf'\bbi\(\s*{STRING}\s*,\s*({STRING})\s*,?\s*\)')


# The text of source files, without the comments that stand on lines of their own.
def written(*patterns):
    files = [path for pattern in patterns for path in SOURCES.glob(pattern) if '.test.' not in path.name]
    return '\n'.join(re.sub(r'(?m)^\s*(?://|\{?/\*).*$', '', path.read_text(encoding='utf-8')) for path in files)


# The character codes in a text that are, or are not, Chinese.
def codes(text, chinese):
    return {ord(character) for character in text if (ord(character) >= CHINESE) == chinese}


### Every character of the site, split by where it is seen. Chinese that is written straight into a component, such as the street
### signs, stands in both editions, and so do the Chinese names of the courses; the rest is met in the Chinese edition only.
EVERYTHING = written('**/*.ts', '**/*.tsx', 'messages/*.json')
SYMBOLS = LATIN | {code for code in codes(EVERYTHING, False) if code > 0x7F}
BOTH = codes(PAIR.sub('', written('components/**/*.ts', 'components/**/*.tsx')), True) | codes(''.join(PAIR.findall(written('lib/education.ts'))), True)
REST = codes(EVERYTHING, True) - BOTH
### The signs in the margins of the English pages (lib/signs.ts) are Chinese: the names of the pages and of the projects, set as headlines.
SIGNS = codes(''.join(re.findall(r'(?m)^    title: (.*)$', written('lib/projects.ts'))), True) | codes(''.join(re.findall(r'"(?:education|projects)": "(.*?)"', written('messages/zh-hk.json'))), True)

# What is made: file name, original, character codes, and the axes of a variable font that are fixed or narrowed.
FILES = [
    ('line-seed-400', 'LINESeedJP-Regular.ttf', SYMBOLS, {}),
    ('line-seed-700', 'LINESeedJP-Bold.ttf', SYMBOLS, {}),
    ('noto-serif-display-italic', 'NotoSerifDisplay-Italic[wdth,wght].ttf', LATIN, {'wdth': 100, 'wght': (300, 400)}),
    ('iansui-both', 'Iansui-Regular.ttf', SYMBOLS | BOTH, {}),
    ('iansui-chinese', 'Iansui-Regular.ttf', REST, {}),
    ('noto-serif-hk-both', 'NotoSerifHK[wght].ttf', (SYMBOLS - LATIN) | BOTH | SIGNS, {'wght': 900}),
    ('noto-serif-hk-chinese', 'NotoSerifHK[wght].ttf', REST - SIGNS, {'wght': 900}),
]
# How the style sheet calls the Chinese faces, and their weights.
FAMILIES = {'iansui': ('Merz Iansui', 400), 'noto-serif-hk': ('Merz Serif HK', 900)}


# Cuts one file out of its original and returns the character codes that it really holds.
def make(folder, name, original, wanted, axes):
    options = subset.Options(flavor='woff2', hinting=False, notdef_outline=True, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14])
    font = TTFont(folder / original)
    held = sorted(wanted & font.getBestCmap().keys())
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=held)
    subsetter.subset(font)
    # The weight is settled after the cut, when there is little left to work on.
    if axes:
        font = instancer.instantiateVariableFont(font, axes)
    subset.save_font(font, HERE / f'{name}.woff2', options)
    return held


# Character codes as a style sheet writes them, neighbours joined into ranges.
def ranges(held):
    runs = []
    for code in held:
        if runs and code == runs[-1][1] + 1:
            runs[-1][1] = code
        else:
            runs.append([code, code])
    return ','.join(f'U+{first:X}' if first == last else f'U+{first:X}-{last:X}' for first, last in runs)


if __name__ == '__main__':
    originals = Path(sys.argv[1])
    originals.mkdir(parents=True, exist_ok=True)
    for name, address in ORIGINALS.items():
        if not (originals / name).exists():
            print('fetching', name)
            urllib.request.urlretrieve(LIBRARY + address, originals / name)
    with ProcessPoolExecutor() as pool:
        jobs = [(name, pool.submit(make, originals, name, *rest)) for name, *rest in FILES]
        made = {name: job.result() for name, job in jobs}
    rules = ['/* Written by build_site_fonts.py: the Chinese faces, and the characters that each file holds. A file is fetched only by a page that shows one of them. */']
    for name, held in made.items():
        print(f'{name:28}{len(held):6} characters {(HERE / (name + ".woff2")).stat().st_size / 1024:6.0f} kB')
        family, weight = next((entry for face, entry in FAMILIES.items() if name.startswith(face)), (None, None))
        if family:
            rules.append(f'@font-face {{\n  font-family: "{family}";\n  font-weight: {weight};\n  font-display: swap;\n  src: url("./{name}.woff2") format("woff2");\n  unicode-range: {ranges(held)};\n}}')
    (HERE / 'han.css').write_text('\n\n'.join(rules) + '\n', encoding='utf-8', newline='\n')
    lacking = REST - set(made['iansui-chinese'])
    if lacking:
        print('Iansui does not have', ' '.join(f'{chr(code)} (U+{code:X})' for code in sorted(lacking)))
