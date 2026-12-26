/// One shape of red paper belongs to each page: the CV's wedge, Education's square, the circle of Projects, the line of a
/// case study and the hole of the 404. Every outline, whatever its corners, is sampled to the same number of points, so any
/// shape can melt into any other by moving point to point, and is torn by hand only when it is drawn. Red is an ink here
/// and never a room: a shape may cross the window, but none may stay behind the reading. Everything in this file is pure
/// geometry; the browser half, which reads the pages' cues and draws, is `components/fx/PageShape.tsx`.
import { rng } from './collage';
import { TOWER } from './tower';

// How much paper is left between a shape and the words it must keep off, in pixels.
const MARGIN = 20;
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

// Everything a pose may measure itself against: the window, the object it stands behind and, if the page marks any, the words
// that it must never run behind. `floor` is set when the shape cannot move out of the way later: it then has to end above that line.
export interface Stage {
  width: number;
  height: number;
  box: Box;
  clear?: Box;
  floor?: number;
}

export type PoseName = 'wedge' | 'square' | 'capstone' | 'circle' | 'wheel' | 'sun' | 'bar' | 'thread' | 'hole';

interface Pose {
  // How much of the scroll the shape travels with: 1 is pasted to the page, 0 is fixed to the window.
  drift: number;
  // The outline once `progress` (0 to 1) of the shape's part of the page has been read.
  outline: (stage: Stage, progress: number) => Outline;
  // Where the shape waits before its first entrance; without one it grows from its own centre.
  entrance?: (stage: Stage) => Outline;
  // What the shape leaves behind it: the opening through which the wall under the poster is seen.
  wake?: (stage: Stage, progress: number) => Outline;
}

// How an edge is torn: `depth` is how far the rip wanders to either side of the line, `lean` how far outside it lies.
export interface Tear {
  depth: number;
  lean?: number;
  seed: number;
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

// How far a strip can run from a point before it would touch the words, or `most` if nothing is in its way. `stepX` and `stepY` are
// the direction, one pixel long, and `half` is half the strip's thickness.
function freeRun({ clear }: Stage, x: number, y: number, stepX: number, stepY: number, half: number, most: number): number {
  if (!clear) return most;
  const [left, top, right, bottom] = [clear.x - MARGIN, clear.y - MARGIN, clear.x + clear.width + MARGIN, clear.y + clear.height + MARGIN];
  for (let run = 0; run < most; run += 4) {
    for (const across of [-1, -0.5, 0, 0.5, 1]) {
      const pointX = x + stepX * run - stepY * half * across;
      const pointY = y + stepY * run + stepX * half * across;
      if (pointX > left && pointX < right && pointY > top && pointY < bottom) return run;
    }
  }
  return most;
}

// Moves a shape to the right until it keeps off the words that stand to the left of its object, by at most this many pixels. On a phone
// the words stand above the object and reach across the page, so there is nowhere to go, and it stays.
function keepOff(outline: Outline, { box, clear }: Stage, most: number): Outline {
  if (!clear || clear.x + clear.width > box.x) return outline;
  let under = 0;
  for (let index = 0; index < outline.length; index += 2) {
    const beside = outline[index + 1] > clear.y - MARGIN && outline[index + 1] < clear.y + clear.height + MARGIN;
    if (beside) under = Math.max(under, clear.x + clear.width + MARGIN - outline[index]);
  }
  return shiftOutline(outline, Math.min(under, most), 0);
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

// How far the page's shape has changed into that of a later section, from 0 to 1. The change sets out as the section comes into view and is
// over once its head stands a fifth of the window from the top. Before anybody has scrolled the first shape is always whole, although
// the next section can be in view already in a tall window.
export function arrivalOf(section: number, scroll: number, height: number): number {
  const end = section - height * 0.2;
  const start = Math.max(0, end - height * 0.75);
  const amount = clamp((scroll - start) / Math.max(height * 0.3, end - start), 0, 1);
  return amount * amount * (3 - 2 * amount);
}

// How many points a torn edge has for each one of the clean outline.
const TEETH = 4;

// The run of a rip, from -1 to 1: slow waves with short fibres on top, joined end to end so the edge closes. It belongs to
// the points and not to their places, so a moving shape keeps the same tear, as paper does.
const rips = new Map<string, Float64Array>();
function ripOf(seed: number, count: number): Float64Array {
  const key = `${seed}/${count}`;
  const known = rips.get(key);
  if (known) return known;
  const random = rng(seed);
  const waves = Array.from({ length: Math.max(3, Math.round(count / 13)) }, () => random() * 2 - 1);
  const rip = Float64Array.from({ length: count }, (_, index) => {
    const place = (index / count) * waves.length;
    const step = Math.floor(place);
    const amount = place - step;
    const wave = between(waves[step], waves[(step + 1) % waves.length], amount * amount * (3 - 2 * amount));
    return wave * 0.62 + (random() * 2 - 1) * 0.38;
  });
  rips.set(key, rip);
  return rip;
}

// Tears an outline by hand. A small scrap is torn more finely than a large one, and a single point not at all.
export function tearOutline(outline: Outline, { depth, lean = 0, seed }: Tear): Outline {
  const count = outline.length / 2;
  const rip = ripOf(seed, count * TEETH);
  let area = 0;
  for (let index = 0; index < count; index += 1) {
    const following = (index + 1) % count;
    area += (outline[index * 2] * outline[following * 2 + 1] - outline[following * 2] * outline[index * 2 + 1]) / 2;
  }
  // Outwards is to the left of an outline that runs clockwise, and to the right of one that does not.
  const outwards = area < 0 ? -1 : 1;
  const scale = Math.min(1, Math.sqrt(Math.abs(area)) / 220);
  const torn = new Float64Array(outline.length * TEETH);
  for (let index = 0; index < count; index += 1) {
    const following = (index + 1) % count;
    const startX = outline[index * 2];
    const startY = outline[index * 2 + 1];
    const acrossX = outline[following * 2] - startX;
    const acrossY = outline[following * 2 + 1] - startY;
    const length = Math.hypot(acrossX, acrossY) || 1;
    for (let tooth = 0; tooth < TEETH; tooth += 1) {
      const place = index * TEETH + tooth;
      const offset = ((lean + rip[place] * depth) * scale * outwards) / length;
      torn[place * 2] = startX + (acrossX * tooth) / TEETH + acrossY * offset;
      torn[place * 2 + 1] = startY + (acrossY * tooth) / TEETH - acrossX * offset;
    }
  }
  return torn;
}

// Whether a point lies inside an outline.
export function insideOutline(outline: Outline, x: number, y: number): boolean {
  let inside = false;
  const count = outline.length / 2;
  for (let index = 0, last = count - 1; index < count; last = index, index += 1) {
    const [startX, startY, endX, endY] = [outline[index * 2], outline[index * 2 + 1], outline[last * 2], outline[last * 2 + 1]];
    if (startY > y !== endY > y && x < ((endX - startX) * (y - startY)) / (endY - startY) + startX) inside = !inside;
  }
  return inside;
}

// Whether an outline without dents hides the whole window.
export function fillsWindow(outline: Outline, width: number, height: number): boolean {
  return insideOutline(outline, 0, 0) && insideOutline(outline, width, 0) && insideOutline(outline, 0, height) && insideOutline(outline, width, height);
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

// The measurements of Lissitzky's wedge, driven in from the right. Reading on opens it, and it stays a true wedge all the
// way: the tip runs far out to the left while the mouth widens.
function wedgeAt({ width, height, box }: Stage, read: number) {
  const progress = clamp(read / 0.82, 0, 1);
  const opened = progress * progress;
  return {
    tipX: between(box.x, -3.4 * width, opened),
    tipY: between(box.y + box.height * 0.46, height * 0.5, progress),
    mouthX: width * 1.08,
    above: between(height * 0.37, height * 1.25, opened),
    below: between(height * 0.44, height * 1.25, opened),
  };
}

// The wedge itself.
function wedge(stage: Stage, read: number): Outline {
  const { tipX, tipY, mouthX, above, below } = wedgeAt(stage, read);
  return sampleOutline([[tipX, tipY], [mouthX, tipY - above], [mouthX, tipY + below]]);
}

// The rip that follows the wedge. It sets out late, runs inside the red and overtakes the window's edges after it, so the red
// is only ever a moving strip and the reader is left with old paper.
function wedgeWake(stage: Stage, read: number): Outline {
  const { tipY, mouthX, above, below } = wedgeAt(stage, read);
  const progress = clamp((read - 0.14) / 0.8, 0, 1);
  const share = between(0.24, 0.97, progress);
  const tipX = between(1.3 * stage.width, -3.1 * stage.width, progress * progress);
  // Until the rip has reached the window it waits outside it.
  if (tipX >= mouthX) return scaleOutline(sampleOutline([[tipX, tipY], [tipX + 1, tipY - 1], [tipX + 1, tipY + 1]]), 0);
  return sampleOutline([[tipX, tipY], [mouthX, tipY - above * share], [mouthX, tipY + below * share]]);
}

// A length of thread dropped on the page, after Duchamp's Standard Stoppages: never quite straight, and drawn as far down as
// it has been read.
function thread(x: number, end: number, height: number, thickness: number): Outline {
  const steps = 14;
  const swayAt = (y: number) => (Math.sin((y / height) * 5.1 + 0.7) * 0.72 + Math.sin((y / height) * 11.7) * 0.28) * thickness * 1.15;
  const side = (edge: number) =>
    Array.from({ length: steps + 1 }, (_, step): Corner => {
      const y = between(-20, end, step / steps);
      return [x + swayAt(y) + edge, y];
    });
  return sampleOutline([...side(thickness / -2), ...side(thickness / 2).reverse()]);
}

/// The poses. Each one is sized from the object it stands behind, so the composition holds from a phone to a wide window. The CV's wedge and
/// the case studies' line are deliberately larger than their places, so the window crops them.
export const POSES: Record<PoseName, Pose> = {
  wedge: {
    drift: 0,
    outline: wedge,
    entrance: (stage) => shiftOutline(wedge(stage, 0), stage.width * 1.1, 0),
    wake: wedgeWake,
  },
  // The square and the circle are thrown into the air with their objects (see the seesaw): each is smaller than the object that hides part of it.
  square: {
    drift: 1,
    outline: (stage) => {
      const { box } = stage;
      const side = box.width * 0.77;
      return keepOff(sampleOutline(slab(box.x + box.width * 0.24, box.y + box.height * 0.42, side, side, 17)), stage, box.width * 0.17);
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
    outline: (stage) => {
      const { box } = stage;
      const radius = box.width * 0.385;
      return keepOff(circleOutline(box.x + box.width * 0.23, box.y + box.height * 0.37, radius), stage, box.width * 0.17);
    },
    entrance: ({ height, box }) => circleOutline(box.x + box.width * 0.5, height * 1.3, box.width * 0.5),
  },
  // The circle again, a wheel now, rolling down the edge of the newspaper as it is read and mostly hidden behind it.
  wheel: {
    drift: 0,
    outline: ({ width, height, box }, progress) => {
      const radius = clamp(Math.min(width, height) * 0.13, 46, 126);
      const edge = box.x + box.width;
      // Where the page leaves no margin for it, only its rim shows at the edge of the window, clear of the words.
      const x = width - edge > radius * 0.5 ? Math.min(edge + radius * 0.16, width - radius * 0.1) : width + radius * 0.74;
      return circleOutline(x, between(height * 0.3, height * 0.8, progress), radius);
    },
  },
  // …and last a low sun behind the hanging objects, sized so that it is a dot in the picture and not its ground.
  sun: {
    drift: 1,
    outline: ({ width, height, box }) => {
      const radius = clamp(Math.min(width, height) * 0.23, 96, 210);
      return circleOutline(box.x + box.width * 0.72, box.y + box.height * 0.5, radius);
    },
  },
  // The line, thrown across the page behind the photograph. It runs out from there both ways, and ends where it would meet the words:
  // on a wide sheet they stand beside it, on a narrow one above. On a page without motion it also ends with its own section, because
  // nothing would pull it out from behind the next one.
  bar: {
    drift: 1,
    outline: (stage) => {
      const { width, height, box, floor = Infinity } = stage;
      const thickness = clamp(Math.min(width, height) * 0.17, 92, 190);
      const [middleX, middleY] = [box.x + box.width * 0.5, box.y + box.height * 0.5];
      const [across, down] = [Math.sin((28 * Math.PI) / 180), Math.cos((28 * Math.PI) / 180)];
      const reach = Math.hypot(width, height) * 0.8;
      const above = freeRun(stage, middleX, middleY, across, -down, thickness / 2, reach);
      const drop = Math.max(0, (floor - middleY - (across * thickness) / 2) / down);
      const below = Math.min(drop, freeRun(stage, middleX, middleY, -across, down, thickness / 2, reach));
      const shift = (above - below) / 2;
      return sampleOutline(slab(middleX + across * shift, middleY - down * shift, thickness, above + below, 28));
    },
    entrance: ({ width, height, box }) => {
      const thickness = clamp(Math.min(width, height) * 0.17, 56, 190);
      return sampleOutline(slab(box.x + box.width * 0.5 + height * 0.9, box.y - height * 1.5, thickness, 4, 28));
    },
  },
  // …and then pulled straight into the margin, where it is drawn as far as the reader has read.
  thread: {
    drift: 0,
    outline: ({ height, box }, progress) =>
      thread(box.x + box.width * 0.5, between(height * 0.3, height * 1.02, progress), height, clamp(box.width * 0.13, 4, 8)),
  },
  hole: {
    drift: 1,
    outline: ({ box }) => circleOutline(box.x + box.width * 0.5, box.y + box.height * 0.5, box.width * 0.5, 0.075),
  },
};

// The outline a pose waits in before its first entrance.
export function entranceOutline(pose: PoseName, stage: Stage): Outline {
  const { entrance, outline } = POSES[pose];
  return entrance ? entrance(stage) : scaleOutline(outline(stage, 0), 0);
}
