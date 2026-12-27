import { describe, expect, it } from 'vitest';
import { densityFor, isSharp, type ScreenFacts } from './detail';

const screen = (width: number, height: number, ratio: number, frugal = false): ScreenFacts => ({ width, height, ratio, frugal });

describe('isSharp', () => {
  it('gives the full scans to 1440p, 4K and Retina screens, held either way', () => {
    expect(isSharp(screen(2560, 1440, 1))).toBe(true);
    expect(isSharp(screen(2560, 1440, 1.5))).toBe(true);
    expect(isSharp(screen(1440, 900, 2))).toBe(true);
    expect(isSharp(screen(1440, 2560, 1))).toBe(true);
  });

  it('gives the lighter copies to Full HD screens and phones, and to whoever saves data', () => {
    expect(isSharp(screen(1920, 1080, 1))).toBe(false);
    expect(isSharp(screen(1536, 864, 1.25))).toBe(false);
    expect(isSharp(screen(393, 852, 3))).toBe(false);
    expect(isSharp(screen(2560, 1440, 1.5, true))).toBe(false);
  });
});

describe('densityFor', () => {
  it('draws a small stage as finely as the screen shows it', () => {
    expect(densityFor(272, 368, 1, false)).toBe(1);
    expect(densityFor(332, 449, 1.65, false)).toBe(1.65);
    expect(densityFor(358, 286, 3, true)).toBe(3);
    expect(densityFor(358, 286, 4, true)).toBe(3);
  });

  it('stays within the budget on a large one, and never below the page itself', () => {
    const density = densityFor(1600, 760, 3, false);
    expect(1600 * 760 * density ** 2).toBeLessThanOrEqual(4_000_001);
    expect(density).toBeGreaterThan(1.5);
    expect(densityFor(2400, 2000, 2, true)).toBe(1);
  });
});
