import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawLot, pickSaying, sayingsFor } from './sayings';

describe('what the head says', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('is short enough to be read in passing, and differs by language', () => {
    for (const chinese of [false, true]) {
      const sayings = sayingsFor(chinese, '2031');
      expect(sayings.length).toBeGreaterThanOrEqual(4);
      expect(new Set(sayings.map(({ word }) => word)).size).toBe(sayings.length);
      for (const { word } of sayings) expect(word.length, word).toBeLessThanOrEqual(4);
      // Whatever carries a date carries the one it is given.
      expect(sayings.some(({ then }) => then === '2031')).toBe(true);
    }
    const han = (chinese: boolean) => sayingsFor(chinese, '2031').filter(({ word }) => /\p{Script=Han}/u.test(word)).length;
    expect(han(false)).toBe(0);
    expect(han(true)).toBeGreaterThan(0);
  });

  it('is drawn by chance from all lots but the last', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 2, max: 9 }), fc.integer({ min: -3, max: 12 }), fc.double({ min: 0, max: 0.999999, noNaN: true }), (count, last, chance) => {
        const lot = drawLot(count, last, chance);
        expect(lot).toBeGreaterThanOrEqual(0);
        expect(lot).toBeLessThan(count);
        expect(lot).not.toBe(last);
      }),
    );
    // Every one of them can come.
    const drawn = Array.from({ length: 100 }, (_, step) => drawLot(5, 2, step / 100));
    expect([...new Set(drawn)].sort()).toEqual([0, 1, 3, 4]);
  });

  it('never comes twice running, not even after a reload', () => {
    let before = pickSaying(false, '2031').word;
    for (let visit = 0; visit < 40; visit += 1) {
      const { word } = pickSaying(false, '2031');
      expect(word).not.toBe(before);
      before = word;
    }
  });

  it('can be asked for by its number, and comes too where the browser keeps nothing', () => {
    window.history.replaceState(null, '', '/en?intro=1&word=2');
    expect(pickSaying(false, '2031').word).toBe('ДАДА');
    window.history.replaceState(null, '', '/en?intro=1&word=99');
    expect(pickSaying(false, '2031').word).toBeTruthy();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(pickSaying(true, '2031').word).toBeTruthy();
  });
});
