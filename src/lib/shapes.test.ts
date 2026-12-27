import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  POSES,
  SHAPE_POINTS,
  arrivalOf,
  bestTurn,
  canGrow,
  circleOutline,
  entranceOutline,
  fillsWindow,
  floodOutline,
  insideOutline,
  mixOutlines,
  outlinePoints,
  sampleOutline,
  scaleOutline,
  tearOutline,
  turnOutline,
  type Outline,
  type PoseName,
  type Stage,
} from './shapes';

const DESKTOP: Stage = { width: 1440, height: 900, box: { x: 960, y: 180, width: 400, height: 520 } };
const PHONE: Stage = { width: 375, height: 812, box: { x: 40, y: 420, width: 300, height: 380 } };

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

describe('changing into the shape of the next section', () => {
  const place = fc.record({ section: fc.integer({ min: 200, max: 9000 }), height: fc.integer({ min: 480, max: 2200 }) });

  it('has not begun while the page is at rest, however tall the window is', async () => {
    await fc.assert(
      fc.property(place, ({ section, height }) => {
        expect(arrivalOf(section, 0, height)).toBe(0);
      }),
    );
  });

  it('goes only forwards as one reads on, and is over once the section stands at the top', async () => {
    await fc.assert(
      fc.property(place, fc.integer({ min: 0, max: 9000 }), fc.integer({ min: 0, max: 900 }), ({ section, height }, scroll, more) => {
        expect(arrivalOf(section, scroll + more, height)).toBeGreaterThanOrEqual(arrivalOf(section, scroll, height));
        expect(arrivalOf(section, Math.max(section, height * 0.3), height)).toBe(1);
      }),
    );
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
      expect(insideOutline(POSES[name].outline(stage, 0), box.x + box.width / 2, box.y + box.height / 2)).toBe(true);
    }
  });

  it('keep the hero’s red off the introduction beside it', () => {
    const { box } = stage;
    // Words that reach a little way into the shape as it would stand without them, at the height of its middle.
    for (const name of ['square', 'circle'] as const) {
      const alone = POSES[name].outline(stage, 0);
      const left = Math.min(...alone.filter((_value, index) => index % 2 === 0));
      const clear = { x: left - 300, y: box.y + box.height * 0.3, width: 330, height: box.height * 0.3 };
      const beside = (outline: Outline) => outline.filter((_value, index) => index % 2 === 0 && outline[index + 1] > clear.y && outline[index + 1] < clear.y + clear.height);
      expect(Math.min(...beside(alone))).toBeLessThan(clear.x + clear.width + 20);
      expect(Math.min(...beside(POSES[name].outline({ ...stage, clear }, 0)))).toBeGreaterThanOrEqual(clear.x + clear.width + 19);
      // Words above it leave it where it is, and so do words that reach across the page.
      expect(POSES[name].outline({ ...stage, clear: { ...clear, y: -2000 } }, 0)).toEqual(alone);
      expect(POSES[name].outline({ ...stage, clear: { ...clear, x: 16, width: box.x + box.width - 16 } }, 0)).toEqual(alone);
    }
  });

  it('open the wedge until it fills the window', () => {
    const { width, height } = stage;
    const corners = [[0, 0], [width, 0], [0, height], [width, height]];
    const covers = (progress: number) => corners.filter(([x, y]) => insideOutline(POSES.wedge.outline(stage, progress), x, y)).length;
    expect(covers(0)).toBeLessThan(4);
    expect(covers(1)).toBe(4);
  });

  it('draw the reading thread longer as the page is read', () => {
    const end = (progress: number) => Math.max(...POSES.thread.outline(stage, progress).filter((_value, index) => index % 2));
    expect(end(0)).toBeLessThan(end(0.5));
    expect(end(1)).toBeGreaterThanOrEqual(stage.height);
  });
});

describe.each([
  ['desktop', DESKTOP],
  ['phone', PHONE],
])('red behind the reading on a %s', (_name, stage) => {
  // How much of the window a shape covers, by counting the points of a grid that fall inside it.
  const share = (outline: Outline) => {
    let hits = 0;
    for (let across = 0; across < 40; across += 1) {
      for (let down = 0; down < 40; down += 1) {
        if (insideOutline(outline, ((across + 0.5) / 40) * stage.width, ((down + 0.5) / 40) * stage.height)) hits += 1;
      }
    }
    return hits / 1600;
  };

  it('has left the window once the wedge has passed, because the paper wall has overtaken it', () => {
    const wake = POSES.wedge.wake!;
    expect(share(wake(stage, 0))).toBe(0);
    expect(fillsWindow(wake(stage, 1), stage.width, stage.height)).toBe(true);
  });

  it('never lets the rip run ahead of the red', () => {
    for (let read = 0; read <= 1; read += 0.05) {
      const red = POSES.wedge.outline(stage, read);
      const rip = POSES.wedge.wake!(stage, read);
      for (let index = 0; index < rip.length; index += 2) {
        const [x, y] = [rip[index], rip[index + 1]];
        if (x > 0 && x < stage.width && y > 0 && y < stage.height) expect(insideOutline(red, x, y)).toBe(true);
      }
    }
  });

  it('stays a small accent beside the newspaper, the hanging objects and a case study', () => {
    for (const name of ['wheel', 'sun', 'thread'] as const) {
      for (const progress of [0, 0.5, 1]) expect(share(POSES[name].outline(stage, progress)), name).toBeLessThan(0.2);
    }
  });
});

describe('the strip behind a photograph', () => {
  // Three case studies: the words beside the photograph on a wide sheet, and above it on a tablet and on a telephone.
  const layouts: [string, Stage][] = [
    ['desktop', { width: 1440, height: 900, box: { x: 740, y: 560, width: 560, height: 360 }, clear: { x: 148, y: 560, width: 530, height: 330 } }],
    ['narrow desktop', { width: 1024, height: 768, box: { x: 520, y: 470, width: 464, height: 300 }, clear: { x: 40, y: 470, width: 420, height: 460 } }],
    ['tablet', { width: 820, height: 1180, box: { x: 40, y: 760, width: 740, height: 470 }, clear: { x: 40, y: 420, width: 740, height: 292 } }],
    ['telephone', { width: 390, height: 844, box: { x: 16, y: 600, width: 358, height: 240 }, clear: { x: 16, y: 330, width: 358, height: 222 } }],
  ];

  it.each(layouts)('never runs behind the words on a %s, and still shows', (_name, stage) => {
    const strip = POSES.bar.outline(stage, 0);
    const clear = stage.clear!;
    for (let across = 0; across <= 24; across += 1) {
      for (let down = 0; down <= 24; down += 1) {
        expect(insideOutline(strip, clear.x + (clear.width * across) / 24, clear.y + (clear.height * down) / 24)).toBe(false);
      }
    }
    // It can be seen past the edges of the photograph, or there would be no line at all.
    const { box } = stage;
    const outside = Array.from({ length: strip.length / 2 }, (_, index) => [strip[index * 2], strip[index * 2 + 1]]).filter(
      ([x, y]) => x > 0 && x < stage.width && y > 0 && (x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height),
    );
    expect(outside.length).toBeGreaterThan(0);
  });

  it.each(layouts)('ends with its own section on a %s when the page has no motion', (_name, stage) => {
    const floor = stage.box.y + stage.box.height + 40;
    const strip = POSES.bar.outline({ ...stage, floor }, 0);
    expect(Math.max(...strip.filter((_, index) => index % 2 === 1))).toBeLessThanOrEqual(floor + 0.001);
    expect(Math.min(...strip.filter((_, index) => index % 2 === 1))).toBeLessThan(stage.box.y);
  });
});

describe('growing into the page cover', () => {
  const { width, height } = DESKTOP;

  it('starts from a shape that can be seen and still has paper round it', () => {
    expect(canGrow(circleOutline(width / 2, height / 2, 200), width, height)).toBe(true);
    // Half out of the window is still in sight.
    expect(canGrow(circleOutline(width, height / 2, 200), width, height)).toBe(true);
    expect(canGrow(POSES.square.outline(DESKTOP, 0), width, height)).toBe(true);
  });

  it('never starts from a shape that has left the window, on any side', () => {
    for (const [x, y] of [[-300, 400], [width + 300, 400], [700, -300], [700, height + 300]]) expect(canGrow(circleOutline(x, y, 200), width, height), `${x},${y}`).toBe(false);
  });

  it('never starts from one that already covers the window', () => {
    expect(canGrow(floodOutline(width, height), width, height)).toBe(false);
  });
});

describe('tearing an edge', () => {
  it('tears the same way every time, and never further than it is told to', async () => {
    const outline = POSES.square.outline(DESKTOP, 0);
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 9999 }), fc.integer({ min: 0, max: 12 }), fc.integer({ min: 0, max: 8 }), (seed, depth, lean) => {
        const torn = tearOutline(outline, { seed, depth, lean });
        expect([...tearOutline(outline, { seed, depth, lean })]).toEqual([...torn]);
        const teeth = torn.length / outline.length;
        for (let index = 0; index < outline.length; index += 2) {
          const strayed = Math.hypot(torn[index * teeth] - outline[index], torn[index * teeth + 1] - outline[index + 1]);
          expect(strayed).toBeLessThanOrEqual(depth + lean + 0.001);
        }
      }),
    );
  });

  it('shows the white core outside the ink, whichever way the outline runs', () => {
    const outline = circleOutline(500, 500, 300);
    const backwards = new Float64Array(outline.length);
    for (let index = 0; index < outline.length; index += 2) {
      backwards[index] = outline[outline.length - 2 - index];
      backwards[index + 1] = outline[outline.length - 1 - index];
    }
    for (const way of [outline, backwards]) {
      const core = tearOutline(way, { seed: 7, depth: 0, lean: 6 });
      for (let index = 0; index < core.length; index += 2) expect(Math.hypot(core[index] - 500, core[index + 1] - 500)).toBeGreaterThan(300);
    }
  });

  it('leaves a point a point', () => {
    const point = scaleOutline(circleOutline(20, 30, 50), 0);
    expect(new Set(points(tearOutline(point, { seed: 3, depth: 9, lean: 4 })))).toEqual(new Set(['20.0,30.0']));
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
