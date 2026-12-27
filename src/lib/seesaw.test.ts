import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { FULL_LEAP, leapUnder, sine, type Leap, type Title, type Writing } from './seesaw';

// Where the upper edge of the title is at a place along the beam, at the height of the leap.
function edgeAt(x: number, title: Title, wedge: number, tilt: number, { dip, hop }: Leap) {
  const atRest = title.top - (x - title.left) * Math.tan((tilt * Math.PI) / 180);
  return atRest - (wedge - x) * (sine(tilt) + sine(dip)) - hop;
}

describe('the leap of the title', () => {
  const title: Title = { left: 150, top: 340, height: 230 };

  it('is a full one where nothing is written above', () => {
    expect(leapUnder([], title, 950, 5)).toEqual(FULL_LEAP);
    // The museum label of a wide window lies under the beam, and is not in the way.
    expect(leapUnder([{ left: 1100, right: 1290, bottom: 560 }], title, 950, 5)).toEqual(FULL_LEAP);
  });

  it('only lifts the title where the words above stand close', () => {
    const { dip, hop } = leapUnder([{ left: 150, right: 650, bottom: 262 }], title, 950, 5);
    expect(dip).toBeLessThan(0.5);
    expect(dip).toBeGreaterThan(-5);
    expect(hop).toBeCloseTo(0, 5);
  });

  it('does not move it at all where the words already touch it', () => {
    expect(leapUnder([{ left: 150, right: 650, bottom: 336 }], title, 950, 5)).toEqual({ dip: -5, hop: 0 });
  });

  it('never throws it into anything written above, wherever that stands', async () => {
    const writing = fc.record({ left: fc.integer({ min: 0, max: 700 }), width: fc.integer({ min: 40, max: 600 }), bottom: fc.integer({ min: 60, max: 420 }) });
    await fc.assert(
      fc.property(fc.array(writing, { minLength: 1, maxLength: 3 }), fc.integer({ min: 3, max: 8 }), (boxes, tilt) => {
        const wedge = 950;
        const writings: Writing[] = boxes.map(({ left, width, bottom }) => ({ left, right: left + width, bottom }));
        const leap = leapUnder(writings, title, wedge, tilt);
        expect(leap.dip).toBeGreaterThanOrEqual(-tilt);
        expect(leap.dip).toBeLessThanOrEqual(FULL_LEAP.dip);
        expect(leap.hop).toBeLessThanOrEqual(FULL_LEAP.hop);
        for (const { left, right, bottom } of writings) {
          for (const x of [left, right].map((end) => Math.max(end, title.left))) {
            const resting = edgeAt(x, title, wedge, tilt, { dip: -tilt, hop: 0 });
            // What the title covers at rest already is the business of the style sheet, and what lies under its middle is not above it.
            if (x >= wedge || bottom >= title.top + title.height / 2) continue;
            expect(edgeAt(x, title, wedge, tilt, leap)).toBeGreaterThanOrEqual(Math.min(resting, bottom) - 0.001);
          }
        }
      }),
    );
  });
});
