import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import zh from '@/messages/zh-hk.json';
import { PROJECTS } from './projects';
import { signText } from './signs';

const ROOT = process.cwd();
const FONTS = join(ROOT, 'src', 'fonts');
const SHEET = readFileSync(join(FONTS, 'han.css'), 'utf8');

// The character codes that each Chinese family holds, as its declarations say.
function held() {
  const families = new Map<string, Set<number>>();
  for (const [, rule] of SHEET.matchAll(/@font-face \{(.*?)\}/gs)) {
    const name = /font-family: "(.+?)"/.exec(rule)![1];
    const characters = families.get(name) ?? new Set<number>();
    for (const range of /unicode-range: (.+?);/.exec(rule)![1].split(',')) {
      const [first, last = first] = range.replace('U+', '').split('-').map((code) => parseInt(code, 16));
      for (let code = first; code <= last; code += 1) characters.add(code);
    }
    families.set(name, characters);
  }
  return families;
}

const CHINESE = /[\u2e80-\u9ffe\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]/g;
// Everything between plain typewriter characters and Chinese: accents, dashes, arrows, stars, raised figures.
const SIGNS = /[\u0080-\u2e7f]/g;

// Every character of one kind in the sources, outside the tests and the comments that stand on lines of their own. The noise of the
// scrambled letters is left out, because it is only painted and any font will do for it.
function used(kind: RegExp) {
  const characters = new Set<string>();
  for (const name of readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })) {
    if (!/\.(ts|tsx|json)$/.test(name) || name.includes('.test.') || name.endsWith('text-fx.ts')) continue;
    const text = readFileSync(join(ROOT, 'src', name), 'utf8').replace(/^\s*(?:\/\/|\{?\/\*).*$/gm, '');
    for (const character of text.match(kind) ?? []) characters.add(character);
  }
  return characters;
}

describe('the site’s own font files', () => {
  it('hold every Chinese character that the site uses; if not, run src/fonts/build_site_fonts.py again', () => {
    const characters = [...used(CHINESE)];
    expect(characters.length).toBeGreaterThan(900);
    for (const [family, codes] of held()) expect({ family, missing: characters.filter((character) => !codes.has(character.codePointAt(0)!)).join('') }).toEqual({ family, missing: '' });
  });

  it('hold every other sign too, because Iansui stands behind every other face', () => {
    const codes = held().get('Merz Iansui')!;
    const signs = [...used(SIGNS)];
    expect(signs.length).toBeGreaterThan(20);
    expect(signs.filter((sign) => !codes.has(sign.codePointAt(0)!)).join(' ')).toBe('');
  });

  it('keep the Chinese signs of the English pages out of the large file', () => {
    const [, ranges] = /url\("\.\/noto-serif-hk-chinese\.woff2"\).*?unicode-range: (.+?);/s.exec(SHEET)!;
    const large = ranges.split(',').map((range) => range.replace('U+', '').split('-').map((code) => parseInt(code, 16)));
    const signs = [zh.nav.education, zh.nav.projects, ...PROJECTS.map(({ title }) => signText(title, 'zh-hk'))].join('');
    const misplaced = [...signs].filter((sign) => large.some(([first, last = first]) => sign.codePointAt(0)! >= first && sign.codePointAt(0)! <= last));
    expect(misplaced.join('')).toBe('');
  });

  it('are all there, and small enough for a phone', () => {
    const files = [...SHEET.matchAll(/url\("\.\/(.+?)"\)/g)].map((match) => match[1]);
    expect(files.length).toBe(4);
    for (const file of files) expect(existsSync(join(FONTS, file)), file).toBe(true);
    expect(files.reduce((sum, file) => sum + statSync(join(FONTS, file)).size, 0)).toBeLessThan(750_000);
  });
});
