import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  POSES,
  SHAPE_POINTS,
  bestTurn,
  circleOutline,
  entranceOutline,
  mixOutlines,
  outlinePoints,
  sampleOutline,
  scaleOutline,
  turnOutline,
  type Outline,
  type PoseName,
  type Stage,
} from './shapes';

const DESKTOP: Stage = { width: 1440, height: 900, box: { x: 960, y: 180, width: 400, height: 520 } };
const PHONE: Stage = { width: 375, height: 812, box: { x: 40, y: 420, width: 300, height: 380 } };

// Whether a point is inside an outline (ray casting).
function contains(outline: Outline, x: number, y: number): boolean {
  let inside = false;
  const count = outline.length / 2;
  for (let index = 0, last = count - 1; index < count; last = index, index += 1) {
    const [ax, ay, bx, by] = [outline[index * 2], outline[index * 2 + 1], outline[last * 2], outline[last * 2 + 1]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

// The points of an outline as sorted text, to compare two outlines whatever their first point.
const points = (outline: Outline) => outlinePoints(outline).split(' ').sort();

describe('sampleOutline', () => {
  it('keeps every corner and always returns the same number of points', async () => {
    const coordinate = fc.integer({ min: -2000, max: 2000 });
    await fc.assert(
      fc.property(fc.uniqueArray(fc.tuple(coordinate, coordinate), { minLength: 3, maxLength: 12, selector: String }), (corners) => {
        const outline = sampleOutline(corners);
        expect(outline).toHaveLength(SHAPE_POINTS * 2);
        const drawn = new Set(points(outline));
        for (const [x, y] of corners) expect(drawn.has(`${x.toFixed(1)},${y.toFixed(1)}`)).toBe(true);
      }),
    );
  });
});

describe('pairing two outlines', () => {
  it('only changes where an outline starts, never its form', async () => {
    const outline = circleOutline(0, 0, 100);
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: SHAPE_POINTS * 3 }), (turn) => {
        expect(points(turnOutline(outline, turn))).toEqual(points(outline));
      }),
    );
  });

  it('finds the start that was moved', () => {
    const outline = POSES.square.outline(DESKTOP, 0);
    const moved = turnOutline(outline, 31);
    expect([...turnOutline(moved, bestTurn(outline, moved))]).toEqual([...outline]);
  });

  it('begins at one shape and ends at the other', () => {
    const from = POSES.wedge.outline(DESKTOP, 0);
    const to = POSES.circle.outline(DESKTOP, 0);
    expect([...mixOutlines(from, to, 0)]).toEqual([...from]);
    mixOutlines(from, to, 1).forEach((value, index) => expect(value).toBeCloseTo(to[index], 6));
  });

  it('draws in to a single point', () => {
    expect(new Set(points(scaleOutline(circleOutline(20, 30, 50), 0)))).toEqual(new Set(['20.0,30.0']));
  });
});

describe.each([
  ['desktop', DESKTOP],
  ['phone', PHONE],
])('the poses on a %s', (_name, stage) => {
  it('have the same number of points, all finite, at every stage of reading', () => {
    for (const name of Object.keys(POSES) as PoseName[]) {
      for (const progress of [0, 0.4, 1]) {
        const outline = POSES[name].outline(stage, progress);
        expect(outline).toHaveLength(SHAPE_POINTS * 2);
        expect(outline.every(Number.isFinite)).toBe(true);
      }
      expect(entranceOutline(name, stage)).toHaveLength(SHAPE_POINTS * 2);
    }
  });

  it('stand behind the object they belong to', () => {
    const { box } = stage;
    for (const name of ['square', 'circle', 'bar', 'hole'] as const) {
      expect(contains(POSES[name].outline(stage, 0), box.x + box.width / 2, box.y + box.height / 2)).toBe(true);
    }
  });

  it('open the wedge until it fills the window', () => {
    const { width, height } = stage;
    const corners = [[0, 0], [width, 0], [0, height], [width, height]];
    const covers = (progress: number) => corners.filter(([x, y]) => contains(POSES.wedge.outline(stage, progress), x, y)).length;
    expect(covers(0)).toBeLessThan(4);
    expect(covers(1)).toBe(4);
  });

  it('draw the reading thread longer as the page is read', () => {
    const end = (progress: number) => Math.max(...POSES.thread.outline(stage, progress).filter((_value, index) => index % 2));
    expect(end(0)).toBeLessThan(end(0.5));
    expect(end(1)).toBeGreaterThanOrEqual(stage.height);
  });
});

describe('the hole of the 404', () => {
  it('is torn, but the same way every time', () => {
    expect([...circleOutline(0, 0, 100, 0.08)]).toEqual([...circleOutline(0, 0, 100, 0.08)]);
    const outline = circleOutline(0, 0, 100, 0.08);
    const reach = Array.from({ length: SHAPE_POINTS }, (_, index) => Math.hypot(outline[index * 2], outline[index * 2 + 1]));
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(4);
  });
});
