/// The opening is composed for the window that it plays in, and never cropped to it. Everything is measured in units of which the shorter side of
/// the window has nine hundred, so that a wide window only gets more room at the sides, and an upright one more room above and below. The flat
/// paper (CSS) and the solid things on it (three.js) take their places from here, and both are looked at by the same camera.

export const UNITS = 900;
// The camera's angle of view from top to bottom, in degrees, and its distance from the sheet in window heights, which is CSS's `perspective`.
export const FOV = 35;
export const DISTANCE = 0.5 / Math.tan((FOV * Math.PI) / 360);
// A frame narrower than this has the name on two lines.
const ONE_LINE = 1180;
// The smallest type that somebody is to read, in CSS pixels.
export const READABLE = 12.5;

export interface Frame {
  // The window's size in units, and how many CSS pixels a unit has.
  width: number;
  height: number;
  unit: number;
  tall: boolean;
}

export interface Place {
  x: number;
  y: number;
}

// How the camera looks at a sheet, written as CSS transforms it: shifted (in units), turned (in degrees) and brought nearer.
export interface View extends Place {
  roll: number;
  pitch: number;
  yaw: number;
  zoom: number;
}

// The first scene: a poster with an instrument on it.
export interface Poster {
  // The ball in the middle, the outer radius of the steel ring around it, and those of the hoops between the two.
  ball: Place & { r: number };
  ring: number;
  hoops: number[];
  // The long black bar between the instrument and the name.
  bar: Place & { length: number };
  // Which way the pen's wedge points, in degrees; it comes from the corner at the upper left.
  wedge: number;
  // The box that the name fills, about its middle, and on how many lines.
  name: Place & { width: number; height: number; lines: number };
  slug: Place & { size: number; anchor: 'start' | 'end' };
}

// Between the two scenes the camera passes a black slab with giant lettering, behind which a head looks out. Poster, slab and collage lie on one long
// strip that the camera follows, sideways in a wide window and downwards in an upright one.
export interface Passage {
  // Where the slab begins and ends along the way, and how far the camera has come when it looks at the head and when it has reached the collage.
  slab: { from: number; to: number };
  stop: number;
  end: number;
  head: Place & { height: number };
  // The lettering before the head: how many rows it has, how high the middle of the first one stands, how wide each may be, and how tall its letters.
  rows: number;
  letters: { y: number; width: number; height: number };
}

// The second scene: Sputnik sits in the sun like a stopper. A hand rises out of Kwun Tong, tears it out of the paper and holds it up.
export interface Collage {
  sun: Place & { r: number };
  // The hole that is left in the sun.
  hole: Place & { r: number };
  // Where the hand shows its catch, how large the ball is, how far beside and above it the things float that came out with it, and how large they are.
  world: Place & { ball: number; orbit: { across: number; up: number }; thing: number };
  // From the fingertips to the wrist, and how far the hand stands before the sheet: as far as the things that circle round it need.
  hand: number;
  rise: number;
  // Where the middle of the shore lies, and how large its houses are.
  town: Place & { size: number };
  // The strips with lettering, the sign on the right and the label on the left.
  title: Strip;
  label: Strip;
}

// A strip of lettering: its left edge and its width, how far down its words begin, how much room they have, and the largest size of their type.
export interface Strip {
  x: number;
  width: number;
  top: number;
  room: number;
  size: number;
}

export const STRAIGHT: View = { x: 0, y: 0, roll: 0, pitch: 0, yaw: 0, zoom: 1 };

// The frame for a window of this many CSS pixels.
export function frameFor(width: number, height: number): Frame {
  const unit = Math.min(width, height) / UNITS;
  return { width: width / unit, height: height / unit, unit, tall: height > width };
}

// The ring is this broad, as a share of its radius, and the hoops lie this far out in the room that it leaves.
export const BREADTH = 0.18;
const hoopsIn = (ring: number) => [0.66, 0.8, 0.94].map((share) => ring * (1 - BREADTH) * share);

// Lays out the poster. `lines` is on how many lines the name could be set at most, which is one in Chinese.
export function posterFor({ width, height, unit, tall }: Frame, lines: number): Poster {
  const size = Math.max(20, READABLE / unit);
  const slugHeight = size * 2.4;
  if (!tall) {
    const ball = { x: width / 2, y: 340, r: 88 };
    const set = Math.min(lines, width < ONE_LINE ? 2 : 1);
    return {
      ball,
      ring: 236,
      hoops: hoopsIn(236),
      bar: { x: width / 2, y: 618, length: Math.min(width - 200, 1280) },
      wedge: (Math.atan2(ball.y + 60, ball.x) * 180) / Math.PI,
      name: { x: width / 2, y: set > 1 ? 766 : 756, width: Math.min(width * 0.84, 1500), height: set > 1 ? 220 : 172, lines: set },
      slug: { x: width - 44, y: 40 + size, size, anchor: 'end' },
    };
  }
  const ring = Math.min(338, height * 0.2);
  const ball = { x: width / 2, y: height * 0.4, r: ring * 0.37 };
  const bar = ball.y + ring + 64;
  const top = bar + 52;
  const nameHeight = Math.min(lines > 1 ? 330 : 240, height - top - slugHeight - 90);
  return {
    ball,
    ring,
    hoops: hoopsIn(ring),
    bar: { x: width / 2, y: bar, length: width - 120 },
    wedge: (Math.atan2(ball.y + 60, ball.x) * 180) / Math.PI,
    name: { x: width / 2, y: top + nameHeight / 2, width: width * 0.86, height: nameHeight, lines },
    slug: { x: 64, y: top + nameHeight + 44 + size, size, anchor: 'start' },
  };
}

// Where the mouth of the head is, how far the card on its forehead stands out above it, and how tall letters before the mouth may be that leave the eyes
// free, as shares of its height.
const MOUTH = 0.41;
const CARD = 0.115;
const LETTERS = 0.26;

// Lays out the passage from the one to the other. The letters stand before the mouth, as Hausmann had the letters ABCD before his own in the
// self-portrait of 1923, so the word speaks for the head; its eyes and the card on the forehead look over it. Below, the head may leave the window.
export function passageFor({ width, height, tall }: Frame): Passage {
  const way = tall ? height : width;
  const strip = { slab: { from: way * 1.04, to: way * 2.44 }, stop: way * 1.24, end: way * 2.5 };
  // Where the card begins. On an upright window that is below the button that skips the sequence.
  const top = tall ? height * 0.092 : 34;
  const size = tall ? Math.min(1330, height * 0.72) : 1000;
  const crown = top + size * CARD;
  const mouth = crown + size * MOUTH + (tall ? 0 : 14);
  return {
    ...strip,
    head: { x: width / 2 + size * 0.02, y: crown + size / 2, height: size },
    rows: tall ? 2 : 1,
    letters: { y: mouth, width: width * (tall ? 0.89 : 0.93), height: size * LETTERS },
  };
}

// The ball that the hand is made to hold (GRASP in hand.ts), as a share of the hand's length.
const BALL = 0.1424;

// The highest of the houses behind which the label runs down, on the scale on which the shore is drawn (TOWN in art.ts).
const HOUSE = 350;

// Lays out the collage.
export function collageFor({ width, height, unit, tall }: Frame): Collage {
  const type = Math.max(26, READABLE / unit);
  // The sign begins as far down as the camera will push it up when it comes nearer, which is more at the side of a wide window.
  const top = height * 0.04 + 10 + (width / height) * 10;
  // The label begins below the button that skips the sequence, and ends above the houses.
  const labelFor = (x: number, wide: number, town: Collage['town']): Strip => {
    const below = 70 / unit + 30;
    return { x, width: type * wide, top: below, room: Math.max(0, town.y - town.size * HOUSE - below - 42), size: type };
  };
  if (!tall) {
    const hand = 540;
    const town = { x: width / 2, y: height, size: Math.max(1, width / 1700) };
    return {
      sun: { x: width / 2, y: 330, r: 296 },
      hole: { x: width / 2 + 30, y: 268, r: 124 },
      world: { x: width / 2 - 34, y: 340, ball: hand * BALL, orbit: { across: 262, up: 262 }, thing: 172 },
      hand,
      rise: 300,
      town,
      // The camera comes nearer, which carries both strips outwards, the further the wider the window is.
      title: { x: width - Math.max(214, width * 0.125), width: 112, top, room: 588 - top, size: 79 },
      label: labelFor(Math.max(58, width * 0.036), 1.9, town),
    };
  }
  const town = { x: width / 2, y: height - 110, size: Math.min(1.08, height / 1700) };
  const hand = Math.min(720, height * 0.42);
  const sun = { x: width * 0.47, y: height * 0.35, r: Math.min(382, height * 0.25) };
  return {
    sun,
    hole: { x: width * 0.5, y: sun.y - sun.r * 0.2, r: hand * 0.23 },
    // The things keep clear of the sign, so they spread upwards and downwards instead.
    world: { x: width * 0.44, y: height * 0.36, ball: hand * BALL, orbit: { across: 215, up: Math.min(430, height * 0.25) }, thing: Math.min(190, height * 0.136) },
    hand,
    rise: Math.min(413, height * 0.26),
    town,
    title: { x: width - 150, width: 108, top, room: height * 0.56 + 32 - top, size: Math.min(128, height * 0.09) },
    label: labelFor(14, 1.7, town),
  };
}

// Where a point of a sheet appears in the frame when it is looked at like this. Points are measured from the upper left corner, and lie `rise`
// above the sheet.
export function appears({ width, height }: Frame, view: View, point: Place, rise = 0): Place {
  const [roll, pitch, yaw] = [view.roll, view.pitch, view.yaw].map((degrees) => (degrees * Math.PI) / 180);
  let x = (point.x - width / 2) * view.zoom;
  let y = (point.y - height / 2) * view.zoom;
  let z = rise * view.zoom;
  [y, z] = [y * Math.cos(pitch) - z * Math.sin(pitch), y * Math.sin(pitch) + z * Math.cos(pitch)];
  [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), z * Math.cos(yaw) - x * Math.sin(yaw)];
  [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)];
  const distance = DISTANCE * height;
  const nearer = distance / (distance - z);
  return { x: width / 2 + (x + view.x) * nearer, y: height / 2 + (y + view.y) * nearer };
}

// The same as a CSS transform, for something that fills the frame and lies `rise` units above the sheet. Whatever stands above the sheet is made
// smaller by as much as it seems larger there, so that it is in its place when the sheet is looked at straight.
export function transformFor({ height, unit }: Frame, { x, y, roll, pitch, yaw, zoom }: View, rise = 0): string {
  const turn = `perspective(${DISTANCE * height * unit}px) translate(${x * unit}px, ${y * unit}px) rotateZ(${roll}deg) rotateY(${yaw}deg) rotateX(${pitch}deg) scale3d(${zoom}, ${zoom}, ${zoom})`;
  return rise ? `${turn} translateZ(${rise * unit}px) scale(${shrinkAt(height, rise)})` : turn;
}

// How much smaller something has to be made that stands `rise` units above the sheet, to look as large as if it lay on it.
export const shrinkAt = (height: number, rise: number) => 1 - rise / (DISTANCE * height);

// The view in which the poster lies like a sheet on a table, with the instrument standing on it. The nearer the name comes, the larger it grows, so
// the camera draws back until the name is safely inside the window, and then moves until it stands in the middle.
export function tableView(frame: Frame, { name }: Poster): View {
  const view: View = { x: 0, y: frame.height * -0.012, roll: -2.4, pitch: 33, yaw: frame.tall ? -4 : -7, zoom: 1.04 };
  const corners = [-1, 1].flatMap((side) => [-1, 1].map((edge) => ({ x: name.x + (side * name.width) / 2, y: name.y + (edge * name.height) / 2 })));
  const margin = Math.min(frame.width, frame.height) * 0.03;
  for (;;) {
    const seen = corners.map((corner) => appears(frame, view, corner));
    const [left, right] = [Math.min(...seen.map(({ x }) => x)), Math.max(...seen.map(({ x }) => x))];
    const bottom = Math.max(...seen.map(({ y }) => y));
    view.x += (frame.width - left - right) / 2;
    if ((right - left < frame.width - margin * 2 && bottom < frame.height - margin) || view.zoom < 0.5) return view;
    view.zoom -= 0.01;
  }
}
