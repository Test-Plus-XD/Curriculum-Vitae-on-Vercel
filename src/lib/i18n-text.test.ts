import { describe, expect, it } from 'vitest';
import { PROJECTS } from './projects';
import { forDropCap } from './i18n-text';

describe('forDropCap', () => {
  it('keeps the space after a word of one letter, which a drop cap would swallow', () => {
    expect(forDropCap('A full-stack platform')).toBe('A\u00a0full-stack platform');
    expect(forDropCap('An assignment on servers')).toBe('An assignment on servers');
    expect(forDropCap('一個全端平台')).toBe('一個全端平台');
  });

  it('changes nothing that can be seen in any description', () => {
    for (const { description } of PROJECTS) {
      for (const text of Object.values(description)) expect(forDropCap(text).replace('\u00a0', ' ')).toBe(text);
    }
  });
});
