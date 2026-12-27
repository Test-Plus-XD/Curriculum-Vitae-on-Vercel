import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getYesterday } from './yesterday';

describe('the date of now', () => {
  it('is that of yesterday in Hong Kong, wherever the clock stands', () => {
    // Noon in Hong Kong.
    expect(getYesterday(new Date('2026-12-27T04:00:00Z'))).toBe('2026-12-26');
    // Half an hour before and after midnight there.
    expect(getYesterday(new Date('2026-12-27T15:30:00Z'))).toBe('2026-12-26');
    expect(getYesterday(new Date('2026-12-27T16:30:00Z'))).toBe('2026-12-27');
  });

  it('keeps the old year for one day', () => {
    expect(getYesterday(new Date('2026-12-31T17:00:00Z'))).toBe('2026-12-31');
    expect(getYesterday(new Date('2027-01-01T17:00:00Z'))).toBe('2027-01-01');
    expect(getYesterday(new Date('2028-02-29T17:00:00Z'))).toBe('2028-02-29');
  });

  // The years of the records are facts. A year anywhere else in the copy, in a component or in the style sheet would be one that somebody has to
  // remember to change.
  it('is written down nowhere', () => {
    const records = /^lib[\\/](casefiles[\\/]|(cv|education|glance|projects)\.ts$)/;
    const present = /(?<!\d)20(2[4-9]|3\d)(?!\d)/;
    const read = (file: string) => readFileSync(join(process.cwd(), 'src', file), 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
    const files = readdirSync(join(process.cwd(), 'src'), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(tsx?|json)$/.test(file) && !file.includes('.test.') && !records.test(file));
    expect(files.length).toBeGreaterThan(100);
    for (const file of files) expect(read(file), file).not.toMatch(present);
    for (const [, words] of read('app/globals.css').matchAll(/content:\s*"([^"]*)"/g)) expect(words).not.toMatch(present);
  });
});
