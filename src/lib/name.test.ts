import { describe, expect, it } from 'vitest';
import { ransomGlyphs } from './collage';
import { CHINESE_NAME, LATIN_NAME, LATIN_UNDER } from './name';
import { PROFILE } from './profile';

const STRIPS = [...LATIN_NAME, ...LATIN_UNDER, CHINESE_NAME];

describe('the name in cut-out letters', () => {
  it('is the name of the profile', () => {
    expect(LATIN_NAME.map(({ text }) => text).join(' ')).toBe(PROFILE.name.en.toUpperCase());
    expect(LATIN_UNDER.map(({ text }) => text).join(' ')).toBe(PROFILE.name.en.toUpperCase());
    expect(CHINESE_NAME.text).toBe(PROFILE.name.zh);
  });

  it('begins with the family name, which leads', () => {
    for (const [first, ...rest] of [LATIN_NAME, LATIN_UNDER, [CHINESE_NAME]]) {
      expect(first.lead).toBeGreaterThan(0);
      rest.forEach(({ lead }) => expect(lead).toBe(0));
    }
    expect(LATIN_NAME[0].text.slice(0, LATIN_NAME[0].lead)).toBe('NG');
    expect(CHINESE_NAME.text.slice(0, CHINESE_NAME.lead)).toBe('吳');
  });

  it('cuts every letter from a paper of its own, and the family name from the strongest', () => {
    for (const { text, seed } of STRIPS) for (const { paper, char } of ransomGlyphs(text, seed)) if (char !== ' ') expect(paper, text).not.toBe('bare');
    for (const strip of [LATIN_NAME[0], LATIN_UNDER[0]]) expect(ransomGlyphs(strip.text, strip.seed).slice(0, 2).map(({ paper }) => paper)).toEqual(['red', 'ink']);
    expect(ransomGlyphs(CHINESE_NAME.text, CHINESE_NAME.seed)[0].paper).toBe('red');
  });
});
