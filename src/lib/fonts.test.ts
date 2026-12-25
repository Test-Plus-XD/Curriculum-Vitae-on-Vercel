import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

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

// Every Chinese character in the sources, outside the tests and the comments that stand on lines of their own.
function used() {
  const characters = new Set<string>();
  for (const name of readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })) {
    if (!/\.(ts|tsx|json)$/.test(name) || name.includes('.test.')) continue;
    const text = readFileSync(join(ROOT, 'src', name), 'utf8').replace(/^\s*(?:\/\/|\{?\/\*).*$/gm, '');
    for (const character of text.match(/[\u2e80-\u9ffe\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]/g) ?? []) characters.add(character);
  }
  return characters;
}

describe('the site’s own font files', () => {
  it('hold every Chinese character that the site uses; if not, run src/fonts/build_site_fonts.py again', () => {
    const characters = [...used()];
    expect(characters.length).toBeGreaterThan(900);
    for (const [family, codes] of held()) expect({ family, missing: characters.filter((character) => !codes.has(character.codePointAt(0)!)).join('') }).toEqual({ family, missing: '' });
  });

  it('are all there, and small enough for a phone', () => {
    const files = [...SHEET.matchAll(/url\("\.\/(.+?)"\)/g)].map((match) => match[1]);
    expect(files.length).toBe(4);
    for (const file of files) expect(existsSync(join(FONTS, file)), file).toBe(true);
    expect(files.reduce((sum, file) => sum + statSync(join(FONTS, file)).size, 0)).toBeLessThan(750_000);
  });
});
