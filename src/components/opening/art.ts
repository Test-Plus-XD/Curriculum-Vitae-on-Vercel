import { rng, tornCirclePath, tornPolygonPath, tornSlab } from '@/lib/collage';
import { BREADTH, type Frame, type Poster } from './layout';

/// The flat paper of the opening's two scenes, as SVG paths. The poster is cut to fit the window it plays in (layout.ts); Kwun Tong is drawn once, on
/// a baseline of its own, and set on the lower edge at the size that the layout gives it. Every tear has a fixed seed, so it is always the same one.

type Corner = [number, number];

// A torn scrap: its printed face, and the white core of the paper that shows here and there along the tear.
export interface Scrap {
  face: string;
  core: string;
}

// A scrap of the poster, which begins as a clean shape in flat ink and is only paper once the pen has struck.
export interface Twin extends Scrap {
  clean: string;
}

// A line, for whatever is drawn on the houses or stands before them.
export interface Stroke {
  d: string;
  width: number;
  dash?: string;
}

const torn = (corners: Corner[], seed: number, depth = 4, step = 18): Scrap => ({
  face: tornPolygonPath(corners, seed, depth, step),
  core: tornPolygonPath(corners, seed + 77, depth * 1.5, step * 1.4),
});

// The clean outlines: straight from corner to corner, and round.
const outline = (corners: Corner[]) => `M${corners.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
const round = (radius: number) => `M${-radius} 0a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0Z`;
const twin = (corners: Corner[], seed: number, depth: number, step: number): Twin => ({ clean: outline(corners), ...torn(corners, seed, depth, step) });

// Turns corners about the origin, by an angle in degrees.
function turned(corners: Corner[], degrees: number): Corner[] {
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return corners.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos]);
}

const box = (width: number, height: number): Corner[] => [
  [-width / 2, -height / 2],
  [width / 2, -height / 2],
  [width / 2, height / 2],
  [-width / 2, height / 2],
];

// A thick C, from one angle to the other in degrees, clockwise as SVG counts them.
function bow(inner: number, outer: number, from: number, to: number): Corner[] {
  const steps = 44;
  const along = (radius: number) =>
    Array.from({ length: steps + 1 }, (_, step): Corner => {
      const angle = ((from + ((to - from) * step) / steps) * Math.PI) / 180;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    });
  return [...along(outer), ...along(inner).reverse()];
}

/// What is flat on the poster, which in the first second is everything. All but the bar is drawn about the middle of the ball.
export function posterArt(frame: Frame, { ball, ring, bar, wedge, hoops }: Poster) {
  // The first shapes are cut for the smaller ring of a wide window, and grow with it.
  const k = ring / 236;
  const sized = (corners: Corner[]): Corner[] => corners.map(([x, y]) => [x * k, y * k]);
  const length = Math.hypot(ball.x, ball.y) + 700;
  const band = ring * BREADTH;
  return {
    // The shapes that follow each other from cut to cut: the elements of the site's own alphabet.
    disc: round(212 * k),
    dot: round(58 * k),
    line: outline(turned(box(Math.max(frame.width, frame.height) * 1.7, 96 * k), -28)),
    bead: round(74 * k),
    triangle: outline(sized([[-262, 176], [236, 208], [26, -262]])),
    square: outline(turned(sized(box(332, 332)), -11)),
    // Lissitzky's wedge. It lies along +x with its point at the origin and is turned about it.
    wedge: twin([[0, 0], [-length, -length * 0.235], [-length, length * 0.215]], 203, 6, 34),
    wedgeTurn: wedge,
    // Nib, ring, ball and hoops in the places in which the blow will make them solid.
    nib: `M0 0 L${-ball.r * 1.05} ${-ball.r * 0.35} Q${-ball.r * 1.8} ${-ball.r * 0.42} ${-ball.r * 2.1} ${-ball.r * 0.28} V${ball.r * 0.28} Q${-ball.r * 1.8} ${ball.r * 0.42} ${-ball.r * 1.05} ${ball.r * 0.35} Z`,
    ball: { clean: round(ball.r), face: tornCirclePath(ball.r, 201, 3, 72), core: tornCirclePath(ball.r * 1.012, 278, 3, 50) } as Twin,
    ring: twin(bow(ring - band, ring, 26, 336), 202, 2.5, 22),
    hoops,
    bar: twin(box(bar.length, 17), 208, 2.4, 34),
  };
}

// The sun that the hand rises in front of, about its own middle. It is torn like a straight edge, for on so large a circle even teeth would show.
export const sunArt = (radius: number) =>
  torn(Array.from({ length: 48 }, (_, step): Corner => [Math.cos((step / 24) * Math.PI) * radius, Math.sin((step / 24) * Math.PI) * radius]), 307, 4.5, 15);

// The hole that Sputnik leaves in the sun, about its middle: the black behind the paper, the flaps that were torn open and stand out around it, each with
// a fold in the shade, and the cracks that ran ahead while the paper still held.
export function holeArt(radius: number) {
  const random = rng(1957);
  const count = 9;
  const at = (angle: number, distance: number): Corner => [Math.cos(angle) * distance, Math.sin(angle) * distance];
  const corners = Array.from({ length: count }, (_, step) => ({
    angle: ((step + random() * 0.5) / count) * Math.PI * 2,
    distance: radius * (0.84 + random() * 0.24),
  }));
  const flaps: string[] = [];
  const folds: string[] = [];
  const cracks: string[] = [];
  corners.forEach(({ angle, distance }, index) => {
    const next = corners[(index + 1) % count];
    const until = next.angle > angle ? next.angle : next.angle + Math.PI * 2;
    const [from, to] = [at(angle, distance), at(until, next.distance)];
    // Every flap leans a little to one side, as paper does that is torn in a hurry.
    const lean = angle + (until - angle) * (0.32 + random() * 0.36);
    const tip = at(lean, radius * (1.26 + random() * 0.3));
    const foot = at(lean, radius * 0.86);
    flaps.push(outline([from, tip, to]));
    folds.push(outline([foot, tip, to]));
    if (index % 2) return;
    const far = radius * (1.52 + random() * 0.24);
    cracks.push(`M${[at(angle, distance * 0.5), at(angle + 0.09, distance * 0.95), at(angle - 0.05, (distance + far) / 2), at(angle + 0.03, far)].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`);
  });
  return { face: torn(corners.map(({ angle, distance }) => at(angle, distance)), 1957, 4, 16).face, flaps: flaps.join(''), folds: folds.join(''), cracks: cracks.join('') };
}

const slab = (x: number, width: number, height: number): Corner[] => [[x - width / 2, 0], [x - width / 2, -height], [x + width / 2, -height], [x + width / 2, 0]];
// A factory block with the tank on its roof.
const factory = (x: number, width: number, height: number): Corner[] => {
  const [left, right] = [x - width / 2, x + width / 2];
  return [[left, 0], [left, -height], [left + width * 0.14, -height], [left + width * 0.14, -height - 24], [left + width * 0.4, -height - 24], [left + width * 0.4, -height], [right, -height], [right, 0]];
};
// Rows of windows, scratched out of the ink from `low` upwards.
const windows = (x: number, width: number, low: number, rows: number, pitch: number, thick: number, dash: string): Stroke[] =>
  Array.from({ length: rows }, (_, row) => ({ d: `M${x - width / 2} ${-low - row * pitch}H${x + width / 2}`, width: thick, dash }));
// How high the railway runs, and how far apart its pillars stand.
const RAILS = 62;
const SPAN = 128;

/// Kwun Tong from the harbour, about 1,800 units wide, with its middle at the origin and the water at zero. The arm comes up in the middle.
export const TOWN = {
  // Lion Rock on the left, with its steep face and its long back, and Kowloon Peak on the right.
  ridge: torn(
    [
      [-1150, 40], [-1150, -140], [-960, -196], [-840, -232], [-700, -204], [-560, -196], [-470, -222], [-424, -262], [-408, -344], [-384, -372], [-330, -384], [-284, -372], [-262, -336], [-206, -322], [-120, -306],
      [-52, -274], [10, -232], [96, -236], [190, -262], [270, -300], [340, -336], [408, -388], [462, -398], [520, -368], [612, -300], [740, -240], [880, -206], [1010, -160], [1150, -146], [1150, 40],
    ],
    401,
    6,
    24,
  ),
  // Housing blocks in the haze.
  far: [slab(-742, 70, 292), slab(-660, 52, 262), slab(-186, 58, 262), slab(178, 62, 276), slab(252, 48, 238), slab(640, 78, 282), slab(812, 64, 312)].map((corners, index) => torn(corners, 410 + index, 3, 20)),
  // The shore, in ink: offices with slanting tops, factory blocks, a housing estate. The houses are low where the arm comes up, and on the right,
  // where a strip of lettering stands behind them.
  near: [
    factory(-880, 176, 172),
    [[-782, 0], [-782, -318], [-706, -350], [-706, 0]] as Corner[],
    [[-694, 0], [-694, -262], [-624, -292], [-624, 0]] as Corner[],
    factory(-520, 182, 156),
    slab(-388, 66, 214),
    factory(-262, 164, 148),
    slab(-128, 86, 112),
    slab(-26, 118, 88),
    slab(92, 108, 104),
    factory(206, 116, 176),
    slab(352, 158, 258),
    [[438, 0], [438, -296], [506, -330], [506, 0]] as Corner[],
    factory(592, 160, 158),
    factory(766, 172, 180),
    slab(908, 92, 206),
  ].map((corners, index) => torn(corners, 430 + index, 2.6, 22)),
  // The quay, and the harbour under it.
  quay: torn([[-1300, 420], [-1300, -26], [1300, -24], [1300, 420]], 450, 3, 26),
  // The derrick of a lighter, and the tower of paper bales on the promenade.
  masts: ['M-420 -20V-262', 'M-420 -40L-566 -286', 'M-420 -262L-566 -286', 'M-420 -262L-384 -20'].map((d): Stroke => ({ d, width: 6 })),
  bales: [0, 1, 2, 3, 4].map((level) => torn(turned(box(38, 34), [-7, 5, -3, 9, -5][level]).map(([x, y]): Corner => [x + 236 + [0, 7, -5, 6, -2][level], y - 45 - level * 36]), 460 + level, 1.4, 12)),
  scratches: [
    ...windows(-880, 150, 88, 4, 22, 7, '26 8'),
    ...windows(-744, 56, 90, 10, 22, 3, '56 0'),
    ...windows(-659, 50, 90, 7, 22, 3, '50 0'),
    ...windows(-520, 152, 88, 3, 22, 7, '26 8'),
    ...windows(-262, 136, 88, 3, 22, 7, '26 8'),
    ...windows(352, 134, 88, 8, 20, 9, '9 11'),
    ...windows(472, 50, 90, 9, 22, 3, '50 0'),
    ...windows(592, 130, 88, 3, 22, 7, '26 8'),
    ...windows(766, 142, 88, 4, 22, 7, '26 8'),
    ...windows(908, 70, 88, 6, 20, 9, '9 11'),
  ],
  // The elevated railway before the houses, with a train on it.
  railway: {
    deck: torn([[-1300, -RAILS - 6], [1300, -RAILS - 6], [1300, -RAILS + 9], [-1300, -RAILS + 9]], 470, 1.6, 40),
    pillars: Array.from({ length: 19 }, (_, index) => torn(slab((index - 9) * SPAN + 40, 17, RAILS), 480 + index, 1.4, 20)),
    cars: Array.from({ length: 5 }, (_, index) => torn([[index * 122, -RAILS - 6], [index * 122, -RAILS - 40], [index * 122 + 117, -RAILS - 40], [index * 122 + 117, -RAILS - 6]], 520 + index, 1.4, 24)),
    panes: { d: `M7 ${-RAILS - 25}H606`, width: 11, dash: '15 6 15 6 15 6 15 6 15 23' } as Stroke,
  },
};

// The slab that the camera passes, torn along the edges that come first and last: the ink, and the white core of the paper under it. For an upright
// window it is laid across, which only swaps the two numbers of every corner.
const tearSlab = (seed: number) => {
  const across = tornSlab(seed, [1.5, 3], [97, 98.5], 13, 34);
  return { across, up: across.replace(/(calc\([^)]*\)) ([\d.]+%)/g, '$2 $1') };
};
export const SLAB = { ink: tearSlab(1922), core: tearSlab(1918) };
