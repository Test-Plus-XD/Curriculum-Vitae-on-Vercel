import { describe, expect, it } from 'vitest';
import { PROJECTS } from './projects';
import { UNIT, fitTitle, widestLine } from './titleFit';

const WIDE = { width: 1144, height: 340, largest: 260 };
const PHONE = { width: 350, height: 300, largest: 130 };

describe('fitting a title to the page', () => {
  it('never breaks a word, however many lines it is given', () => {
    expect(widestLine('NOXELIA', 4)).toBe(widestLine('NOXELIA', 1));
    expect(widestLine('Pour Rice', 2)).toBeLessThan(widestLine('Pour Rice', 1));
  });

  it('lets a Chinese title break between any two characters', () => {
    expect(widestLine('電腦倫理專題報告', 2)).toBeCloseTo(widestLine('電腦倫理', 1), 0);
  });

  it('sets a short title much larger than a long one', () => {
    expect(fitTitle('Pour Rice', WIDE)).toBeLessThan(fitTitle('Discord Auto-Reply for DeepSeek Harness', WIDE));
  });

  // Sizes in pixels that have been looked at on the page, in a wide window and on a telephone. A change here is a change of a headline.
  it.each([
    ['Pour Rice', 252, 130],
    ['NØXELIA', 224, 69],
    ['Steam-like E-Commerce Platform', 113, 59],
    ['計算機倫理專題簡報', 116, 105],
  ])('sets %s in %i and %i pixels', (title, wide, phone) => {
    const size = (box: typeof WIDE) => Math.round(Math.min(box.largest, box.width / (fitTitle(title, box) * UNIT)));
    expect([size(WIDE), size(PHONE)]).toEqual([wide, phone]);
  });

  it('keeps every project title inside the page in both languages', () => {
    for (const project of PROJECTS) {
      for (const title of [project.title.en, project.title.zh]) {
        for (const box of [WIDE, PHONE]) {
          const units = fitTitle(title, box);
          const size = Math.min(box.largest, box.width / (units * UNIT));
          expect(size, title).toBeGreaterThan(box === WIDE ? 70 : 34);
          expect(units * size * UNIT, title).toBeLessThanOrEqual(box.width + 1);
        }
      }
    }
  });
});
