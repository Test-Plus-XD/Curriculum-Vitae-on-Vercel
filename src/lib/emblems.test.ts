import { describe, expect, it } from 'vitest';
import { CUTS } from './cuts';
import { EMBLEMS, type Emblem } from './emblems';
import { PROJECT_IDS } from './projects';

describe('the emblems', () => {
  it('stand for every project, and for nothing else', () => {
    expect(Object.keys(EMBLEMS).sort()).toEqual([...PROJECT_IDS].sort());
  });

  it('are fifteen different objects', () => {
    const first = Object.values<Emblem>(EMBLEMS).map(({ parts }) => parts[0]);
    expect(new Set(first).size).toBe(first.length);
  });

  it('are put together only from parts printed on sheets of one size', () => {
    for (const [id, { parts }] of Object.entries<Emblem>(EMBLEMS)) {
      const sizes = new Set(parts.map((part) => `${CUTS[part].width}×${CUTS[part].height}`));
      expect(sizes.size, id).toBe(1);
    }
  });

  it('stay mostly on the page, and are sharp enough for the size they are shown at', () => {
    for (const [id, { parts, width, over }] of Object.entries<Emblem>(EMBLEMS)) {
      expect(over, id).toBeGreaterThanOrEqual(0);
      expect(over, id).toBeLessThanOrEqual(0.2);
      // At least one pixel of the print to one CSS pixel in a window of 1440.
      expect(CUTS[parts[0]].width / (width * 14.4), id).toBeGreaterThanOrEqual(1);
    }
  });

  // The outline runs down the left side from the top to the bottom, and is closed along the right.
  it('have an outline that text can be set against', () => {
    for (const [id, { contour }] of Object.entries<Emblem>(EMBLEMS)) {
      expect(contour, id).toMatch(/^polygon\((\d+% \d+%, )+100% 100%, 100% 0%\)$/);
      const points = [...contour.matchAll(/(\d+)% (\d+)%/g)].map(([, x, y]) => [Number(x), Number(y)]).slice(0, -2);
      expect(points[0][1], id).toBe(0);
      expect(points.at(-1)![1], id).toBe(100);
      for (let index = 1; index < points.length; index += 1) expect(points[index][1], id).toBeGreaterThanOrEqual(points[index - 1][1]);
      expect(Math.min(...points.map(([x]) => x)), id).toBeLessThanOrEqual(5);
    }
  });
});
