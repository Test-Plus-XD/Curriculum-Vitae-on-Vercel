/// One solid shape belongs to each page: the CV's wedge, Education's square, the circle of Projects, the line of a case
/// study and the hole of the 404. Every outline, whatever its corners, is sampled to the same number of points, so any
/// shape can melt into any other by moving point to point. Everything here is pure geometry; the browser half, which
/// reads the pages' cues and draws, is `components/fx/PageShape.tsx`.
import { rng } from './collage';
import { TOWER } from './tower';

// How many points every outline has. Corners always fall exactly on a point, so straight edges stay straight.
export const SHAPE_POINTS = 96;

// An outline as a flat list of window coordinates: x0, y0, x1, y1 and so on, clockwise from the left.
export type Outline = Float64Array;
export type Corner = readonly [x: number, y: number];

// The object on the page that a shape belongs to (a statue, a photograph), in window coordinates.
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Everything a pose may measure itself against: the window and the object it stands behind.
export interface Stage {
  width: number;
  height: number;
  box: Box;
}

export type PoseName = 'wedge' | 'square' | 'capstone' | 'circle' | 'sun' | 'bar' | 'thread' | 'hole';

interface Pose {
  // How much of the scroll the shape travels with: 1 is pasted to the page, 0 is fixed to the window.
  drift: number;
  // The outline once `progress` (0 to 1) of the shape's part of the page has been read.
  outline: (stage: Stage, progress: number) => Outline;
  // Where the shape waits before its first entrance; without one it grows from its own centre.
  entrance?: (stage: Stage) => Outline;
}

// Keeps a value within two limits.
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

// Reads a value between two others.
const between = (from: number, to: number, amount: number) => from + (to - from) * amount;

// Shares the points between the edges by length, so long edges are not left coarse, and pins one to each corner.
export function sampleOutline(corners: readonly Corner[], count = SHAPE_POINTS): Outline {
  const edges = corners.map((corner, index) => {
    const following = corners[(index + 1) % corners.length];
    return Math.hypot(following[0] - corner[0], following[1] - corner[1]);
  });
  const perimeter = edges.reduce((sum, length) => sum + length, 0) || 1;
  const spare = count - corners.length;
  const shares = edges.map((length) => 1 + Math.floor((length / perimeter) * spare));
  // Rounding down leaves a few points over: they go to the longest edges.
  const longest = edges.map((_, index) => index).sort((first, second) => edges[second] - edges[first]);
  let left = count - shares.reduce((sum, share) => sum + share, 0);
  for (let turn = 0; left > 0; turn += 1, left -= 1) shares[longest[turn % longest.length]] += 1;

  const outline = new Float64Array(count * 2);
  let cursor = 0;
  corners.forEach((corner, index) => {
    const following = corners[(index + 1) % corners.length];
    for (let step = 0; step < shares[index]; step += 1) {
      const amount = step / shares[index];
      outline[cursor] = between(corner[0], following[0], amount);
      outline[cursor + 1] = between(corner[1], following[1], amount);
      cursor += 2;
    }
  });
  return outline;
}

// A circle, or with `tear` above zero a hole ripped by hand: the same ragged edge every time for the same size of tear.
export function circleOutline(x: number, y: number, radius: number, tear = 0, count = SHAPE_POINTS): Outline {
  const outline = new Float64Array(count * 2);
  const random = rng(1926);
  for (let index = 0; index < count; index += 1) {
    const angle = Math.PI + (index / count) * Math.PI * 2;
    const reach = radius * (1 + (random() - 0.5) * tear + Math.sin(angle * 3 + 1) * tear * 0.35);
    outline[index * 2] = x + Math.cos(angle) * reach;
    outline[index * 2 + 1] = y + Math.sin(angle) * reach;
  }
  return outline;
}

// A rectangle turned about its centre.
function slab(x: number, y: number, width: number, height: number, degrees: number): Corner[] {
  const angle = (degrees * Math.PI) / 180;
  const corners: Corner[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  return corners.map(([across, down]) => {
    const offsetX = across * width;
    const offsetY = down * height;
    return [x + offsetX * Math.cos(angle) - offsetY * Math.sin(angle), y + offsetX * Math.sin(angle) + offsetY * Math.cos(angle)];
  });
}

// Moves a whole outline without changing its form.
export function shiftOutline(outline: Outline, x: number, y: number): Outline {
  return outline.map((value, index) => value + (index % 2 ? y : x));
}

// Draws an outline in towards its own centre; at 0 it is a single point.
export function scaleOutline(outline: Outline, amount: number): Outline {
  const count = outline.length / 2;
  let x = 0;
  let y = 0;
  for (let index = 0; index < count; index += 1) {
    x += outline[index * 2] / count;
    y += outline[index * 2 + 1] / count;
  }
  return outline.map((value, index) => between(index % 2 ? y : x, value, amount));
}

// Starts an outline at another of its points. The drawn shape is the same; only the pairing with other shapes changes.
export function turnOutline(outline: Outline, turn: number): Outline {
  const count = outline.length / 2;
  const turned = new Float64Array(outline.length);
  for (let index = 0; index < count; index += 1) {
    const source = (index + turn) % count;
    turned[index * 2] = outline[source * 2];
    turned[index * 2 + 1] = outline[source * 2 + 1];
  }
  return turned;
}

// The start that pairs two outlines with the least travel, so a shape never twists through itself on the way.
export function bestTurn(from: Outline, to: Outline): number {
  const count = to.length / 2;
  let best = 0;
  let least = Infinity;
  for (let turn = 0; turn < count; turn += 1) {
    let travel = 0;
    for (let index = 0; index < count && travel < least; index += 1) {
      const source = (index + turn) % count;
      travel += (from[index * 2] - to[source * 2]) ** 2 + (from[index * 2 + 1] - to[source * 2 + 1]) ** 2;
    }
    if (travel < least) {
      least = travel;
      best = turn;
    }
  }
  return best;
}

// The outline part of the way from one shape to another; both must have the same number of points.
export function mixOutlines(from: Outline, to: Outline, amount: number): Outline {
  return from.map((value, index) => between(value, to[index], amount));
}

// Writes an outline as the `points` of an SVG polygon, or with a unit as the points of a CSS `polygon()`.
export function outlinePoints(outline: Outline, unit = ''): string {
  const points: string[] = [];
  for (let index = 0; index < outline.length; index += 2) {
    points.push(`${outline[index].toFixed(1)}${unit}${unit ? ' ' : ','}${outline[index + 1].toFixed(1)}${unit}`);
  }
  return points.join(unit ? ',' : ' ');
}

// A window full of ink, a little larger than the window so no edge ever shows.
export function floodOutline(width: number, height: number): Outline {
  return sampleOutline([[width * -0.05, height * -0.05], [width * 1.05, height * -0.05], [width * 1.05, height * 1.05], [width * -0.05, height * 1.05]]);
}

// Whether any of an outline can be seen, and whether it leaves no paper showing at the window's corners. The shape can only
// grow into the page cover if it starts from something visible that has somewhere left to go.
export function canGrow(outline: Outline, width: number, height: number): boolean {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (let index = 0; index < outline.length; index += 2) {
    left = Math.min(left, outline[index]);
    right = Math.max(right, outline[index]);
    top = Math.min(top, outline[index + 1]);
    bottom = Math.max(bottom, outline[index + 1]);
  }
  const seen = right > 0 && left < width && bottom > 0 && top < height;
  const fills = left <= 0 && right >= width && top <= 0 && bottom >= height;
  return seen && !fills;
}

// Lissitzky's wedge, driven in from the right. Reading on opens it until it fills the window, and it stays a true wedge
// all the way: the tip runs far out to the left while the mouth widens.
function wedge({ width, height, box }: Stage, read: number): Outline {
  const progress = clamp(read / 0.82, 0, 1);
  const opened = progress * progress;
  const tipX = between(box.x, -3.4 * width, opened);
  const tipY = between(box.y + box.height * 0.46, height * 0.5, progress);
  const mouthX = width * 1.08;
  const above = between(height * 0.37, height * 1.25, opened);
  const below = between(height * 0.44, height * 1.25, opened);
  return sampleOutline([[tipX, tipY], [mouthX, tipY - above], [mouthX, tipY + below]]);
}

/// The poses. Each one is sized from the object it stands behind, so the composition holds from a phone to a wide window,
/// and is deliberately larger than its place, so the window crops it.
export const POSES: Record<PoseName, Pose> = {
  wedge: {
    drift: 0,
    outline: wedge,
    entrance: (stage) => shiftOutline(wedge(stage, 0), stage.width * 1.1, 0),
  },
  square: {
    drift: 1,
    outline: ({ width, height, box }) => {
      const side = Math.max(box.width * 1.42, Math.min(width, height) * 0.7);
      return sampleOutline(slab(box.x + box.width * 0.54, box.y + box.height * 0.46, side, side, -8));
    },
    entrance: ({ width, height, box }) => sampleOutline(slab(width * 1.3, -height * 0.5, box.width, box.width, -74)),
  },
  // The square again, shrunk to one course among nineteen and balanced on the top of their tower.
  capstone: {
    drift: 1,
    outline: ({ box }) => sampleOutline(slab(box.x + box.width * 0.5, box.y + box.height * 0.5, box.width, box.height, TOWER.capAngle)),
  },
  circle: {
    drift: 1,
    outline: ({ width, height, box }) => {
      const radius = Math.max(box.width * 0.96, Math.min(width, height) * 0.44);
      return circleOutline(box.x + box.width * 0.56, box.y + box.height * 0.5, radius);
    },
    entrance: ({ width, height, box }) => circleOutline(box.x + box.width * 0.5, height * 1.7, Math.min(width, height) * 0.4),
  },
  // The circle again, risen behind the newspaper until only its edge shows past the page.
  sun: {
    drift: 0,
    outline: ({ width, height }) => circleOutline(width / 2, height / 2, Math.hypot(width, height) * 0.43),
  },
  // The line, thrown across the page behind the photograph…
  bar: {
    drift: 1,
    outline: ({ width, height, box }) => {
      const thickness = clamp(Math.min(width, height) * 0.17, 56, 190);
      return sampleOutline(slab(box.x + box.width * 0.5, box.y + box.height * 0.5, thickness, Math.hypot(width, height) * 1.6, 28));
    },
    entrance: ({ width, height, box }) => {
      const thickness = clamp(Math.min(width, height) * 0.17, 56, 190);
      return sampleOutline(slab(box.x + box.width * 0.5 + height * 0.9, box.y - height * 1.5, thickness, 4, 28));
    },
  },
  // …and then pulled straight into the margin, where it is drawn as far as the reader has read.
  thread: {
    drift: 0,
    outline: ({ height, box }, progress) => {
      const thickness = clamp(box.width * 0.16, 4, 10);
      const end = between(height * 0.3, height * 1.02, progress);
      return sampleOutline(slab(box.x + box.width * 0.5, end / 2 - 10, thickness, end + 20, 0));
    },
  },
  hole: {
    drift: 1,
    outline: ({ width, height, box }) =>
      circleOutline(box.x + box.width * 0.5, box.y + box.height * 0.48, Math.max(box.width * 0.72, Math.min(width, height) * 0.36), 0.075),
  },
};

// The outline a pose waits in before its first entrance.
export function entranceOutline(pose: PoseName, stage: Stage): Outline {
  const { entrance, outline } = POSES[pose];
  return entrance ? entrance(stage) : scaleOutline(outline(stage, 0), 0);
}
