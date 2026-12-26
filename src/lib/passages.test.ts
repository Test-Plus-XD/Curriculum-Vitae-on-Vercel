import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { glideTime, restFor, type Passage } from './passages';

// The poster and the CV below it, and then the first two semesters.
const PASSAGES: Passage[] = [
  { from: 0, to: 1265, leave: 24, back: 225 },
  { from: 2000, to: 3000, leave: 120, back: 120 },
  { from: 3000, to: 4000, leave: 120, back: 120 },
];

describe('restFor', () => {
  it('takes a visitor on to the next view, or back to the last one', () => {
    expect(restFor(PASSAGES, 100, 1)).toBe(1265);
    expect(restFor(PASSAGES, 900, -1)).toBe(0);
    expect(restFor(PASSAGES, 3500, 1)).toBe(4000);
    expect(restFor(PASSAGES, 3500, -1)).toBe(3000);
  });

  it('leaves whoever is still reading at either end alone', () => {
    expect(restFor(PASSAGES, 20, 1)).toBeNull();
    expect(restFor(PASSAGES, 1100, -1)).toBeNull();
    expect(restFor(PASSAGES, 3100, 1)).toBeNull();
  });

  it('does nothing at a view itself, between the passages, or without a direction', () => {
    expect(restFor(PASSAGES, 0, 1)).toBeNull();
    expect(restFor(PASSAGES, 1265, -1)).toBeNull();
    expect(restFor(PASSAGES, 3000, 1)).toBeNull();
    expect(restFor(PASSAGES, 1600, 1)).toBeNull();
    expect(restFor(PASSAGES, 600, 0)).toBeNull();
  });

  it('never pulls anybody back against their own direction', async () => {
    await fc.assert(
      fc.property(fc.double({ min: 0, max: 4500, noNaN: true }), fc.constantFrom(1, -1), (here, way) => {
        const rest = restFor(PASSAGES, here, way);
        expect(rest === null || Math.sign(rest - here) === way).toBe(true);
      }),
    );
  });
});

describe('glideTime', () => {
  it('grows with the distance, within reason', () => {
    expect(glideTime(50)).toBe(0.55);
    expect(glideTime(-600)).toBeCloseTo(0.98, 2);
    expect(glideTime(9000)).toBe(1.7);
  });
});
