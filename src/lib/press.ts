/// The printing press behind the pages. The window is the press, and the page is the paper that runs through it: a pair of gears stands
/// in the left margin, a flywheel and its train of rollers in the right one, and the rims that face the page move along with it. All of
/// this is plain geometry in pixels of the window; `components/fx/RotaryPress.tsx` draws the parts and turns them.

// The window, and the blank strip on either side of the text.
export interface Room {
  width: number;
  height: number;
  margin: number;
}

// One turning part. Its outline and its circles are drawn round its own centre.
export interface Wheel {
  x: number;
  y: number;
  // The radius at which it touches its neighbour, and the distance from its centre to its farthest point.
  radius: number;
  reach: number;
  // Its angle in radians while the page is at rest, and which way it turns as the page moves up: 1 is clockwise.
  turn: number;
  way: 1 | -1;
  // The metal, with the openings cut out of it, and the circles engraved on it.
  body: string;
  lines: string;
}

export interface Press {
  wheels: Wheel[];
  // What stays in place while the wheels turn: the shadow on them, their axes, and the paper threaded through the rollers.
  shade: string;
  axes: string;
  paper: string;
  // Whether the press stands beside the text. In a narrow window there is no room for that, and it lies behind the words instead.
  beside: boolean;
  // How far a rim may move from one frame to the next, in pixels.
  topStep: number;
}

const TURN = Math.PI * 2;
// The teeth of the two gears, and the direction in which the small one sits, seen from the centre of the large one. It is steep enough
// for the small one never to stand further into the page than the large one.
export const TEETH = { gear: 72, pinion: 21 } as const;
const PINION_AT = -1.02;
// Light comes from the upper left, so the shadow lies towards this angle.
const SHADOW = 0.75;
// The narrowest margin that shows enough of a wheel to be worth it.
const ROOM_ENOUGH = 56;

const short = (value: number) => value.toFixed(1);

// A point at a distance and an angle from a centre, as path data.
const at = (radius: number, angle: number, x = 0, y = 0) => `${short(x + radius * Math.cos(angle))} ${short(y + radius * Math.sin(angle))}`;

// A path that runs along a circle to another point of it.
const along = (radius: number, clockwise: boolean, end: string) => `A${short(radius)} ${short(radius)} 0 0 ${clockwise ? 1 : 0} ${end}`;

// A whole circle.
function circle(radius: number, x = 0, y = 0): string {
  return `M${at(radius, 0, x, y)}${along(radius, true, at(radius, Math.PI, x, y))}${along(radius, true, at(radius, 0, x, y))}Z`;
}

// The outline of a gear. `size` is the height of a tooth above the circle on which two gears touch. The first tooth points to the right.
export function gearOutline(teeth: number, radius: number, size: number): string {
  const tip = radius + size;
  const root = radius - size * 1.2;
  const step = TURN / teeth;
  const parts = Array.from({ length: teeth }, (_, index) => {
    const middle = index * step;
    const start = at(root, middle - step * 0.33);
    return [
      index === 0 ? `M${start}` : along(root, true, start),
      `L${at(radius, middle - step * 0.24)}`,
      `Q${at(radius + size * 0.7, middle - step * 0.2)} ${at(tip, middle - step * 0.12)}`,
      along(tip, true, at(tip, middle + step * 0.12)),
      `Q${at(radius + size * 0.7, middle + step * 0.2)} ${at(radius, middle + step * 0.24)}`,
      `L${at(root, middle + step * 0.33)}`,
    ].join('');
  });
  return `${parts.join('')}${along(root, true, at(root, -step * 0.33))}Z`;
}

// The openings between the arms of a wheel, from the hub to the rim, with rounded corners. The arms are a little slimmer at the rim, and
// `bend` curves them like those of an old cast flywheel.
function openings(arms: number, hub: number, rim: number, thickness: number, bend = 0): string {
  const corner = 9;
  const middle = (hub + rim) / 2;
  return Array.from({ length: arms }, (_, index) => {
    const first = { hub: (index / arms) * TURN + thickness / hub, rim: (index / arms) * TURN + (thickness * 0.72) / rim + bend };
    const last = { hub: ((index + 1) / arms) * TURN - thickness / hub, rim: ((index + 1) / arms) * TURN - (thickness * 0.72) / rim + bend };
    return [
      `M${at(hub, first.hub + corner / hub)}`,
      along(hub, true, at(hub, last.hub - corner / hub)),
      `Q${at(hub, last.hub)} ${at(hub + corner, last.hub)}`,
      `C${at(middle * 0.86, last.hub + bend * 0.12)} ${at(middle * 1.2, last.rim - bend * 0.32)} ${at(rim - corner, last.rim)}`,
      `Q${at(rim, last.rim)} ${at(rim, last.rim - corner / rim)}`,
      along(rim, false, at(rim, first.rim + corner / rim)),
      `Q${at(rim, first.rim)} ${at(rim - corner, first.rim)}`,
      `C${at(middle * 1.2, first.rim - bend * 0.32)} ${at(middle * 0.86, first.hub + bend * 0.12)} ${at(hub + corner, first.hub)}`,
      `Q${at(hub, first.hub)} ${at(hub, first.hub + corner / hub)}Z`,
    ].join('');
  }).join('');
}

// A ring of round holes.
function holes(count: number, radius: number, size: number): string {
  return Array.from({ length: count }, (_, index) => {
    const angle = ((index + 0.5) / count) * TURN;
    return circle(size, radius * Math.cos(angle), radius * Math.sin(angle));
  }).join('');
}

// An engraver's shadow: fine lines round the centre of a wheel that grow shorter towards the light, every other one a little more.
function shadow(wheel: { x: number; y: number }, from: number, to: number, lines: number, middle: number, spread: number): string {
  return Array.from({ length: lines }, (_, index) => {
    const depth = index / (lines - 1);
    const radius = from + (to - from) * depth;
    const half = spread * (0.3 + 0.7 * Math.sin(Math.PI * (0.1 + depth * 0.82))) * (index % 2 ? 0.86 : 1);
    return `M${at(radius, middle - half, wheel.x, wheel.y)}${along(radius, true, at(radius, middle + half, wheel.x, wheel.y))}`;
  }).join('');
}

// The two gears, whose teeth meet gap on tooth however far they have turned. `edge` is how far they stand into the window.
function gearPair(room: Room, edge: number, size: number) {
  const radius = { gear: (TEETH.gear * size) / 2, pinion: (TEETH.pinion * size) / 2 };
  const x = edge - radius.gear - size;
  const y = room.height * 0.64;
  // Where the large gear's teeth are at the point of contact: 0 in the middle of a tooth, a half in the middle of a gap.
  const phase = ((PINION_AT * TEETH.gear) / TURN) % 1;
  const gear: Wheel = {
    x,
    y,
    radius: radius.gear,
    reach: radius.gear + size + 2,
    turn: 0,
    way: -1,
    body: gearOutline(TEETH.gear, radius.gear, size) + openings(6, radius.gear * 0.27, radius.gear * 0.8, radius.gear * 0.05),
    lines: circle(radius.gear * 0.2) + circle(radius.gear * 0.075) + circle(radius.gear * 0.86) + holes(6, radius.gear * 0.14, radius.gear * 0.014),
  };
  const pinion: Wheel = {
    x: x + (radius.gear + radius.pinion) * Math.cos(PINION_AT),
    y: y + (radius.gear + radius.pinion) * Math.sin(PINION_AT),
    radius: radius.pinion,
    reach: radius.pinion + size + 2,
    turn: PINION_AT + Math.PI - ((0.5 - phase) * TURN) / TEETH.pinion,
    way: 1,
    body: gearOutline(TEETH.pinion, radius.pinion, size) + holes(5, radius.pinion * 0.55, radius.pinion * 0.15),
    lines: circle(radius.pinion * 0.8) + circle(radius.pinion * 0.3) + circle(radius.pinion * 0.13),
  };
  const shade =
    shadow(gear, gear.radius * 0.875, gear.radius * 0.945, 7, 0.55, 0.8) +
    shadow(gear, gear.radius * 0.806, gear.radius * 0.853, 5, 0.55, 0.62) +
    shadow(gear, gear.radius * 0.09, gear.radius * 0.19, 6, SHADOW, 1.1) +
    shadow(pinion, pinion.radius * 0.33, pinion.radius * 0.77, 13, SHADOW, 0.6);
  return { wheels: [gear, pinion], shade };
}

// The flywheel, and under it three rollers that touch one another, each with its size as a share of the window's height and the
// direction in which it sits, seen from the one before.
function rollerTrain(room: Room, edge: number, rollers: readonly (readonly [size: number, direction: number])[]) {
  const radius = room.height * 0.34;
  const flywheel: Wheel = {
    x: room.width - edge + radius,
    y: room.height * 0.33,
    radius,
    reach: radius + 2,
    turn: 0.21,
    way: 1,
    body: circle(radius) + openings(6, radius * 0.2, radius * 0.85, radius * 0.06, 0.42),
    lines: circle(radius * 0.965) + circle(radius * 0.885) + circle(radius * 0.15) + circle(radius * 0.065),
  };
  let shade = shadow(flywheel, radius * 0.895, radius * 0.957, 8, 2.35, 0.85) + shadow(flywheel, radius * 0.075, radius * 0.145, 5, 2.4, 1.1);
  const wheels = [flywheel];
  for (const [size, direction] of rollers) {
    const before = wheels[wheels.length - 1];
    const own = room.height * size;
    const roller: Wheel = {
      x: before.x + (before.radius + own) * Math.cos(direction),
      y: before.y + (before.radius + own) * Math.sin(direction),
      radius: own,
      reach: own + 2,
      turn: 0.35,
      way: before.way === 1 ? -1 : 1,
      body: circle(own) + holes(4, own * 0.6, own * 0.13),
      lines: circle(own * 0.9) + circle(own * 0.3) + circle(own * 0.14),
    };
    shade += shadow(roller, own * 0.33, own * 0.87, Math.max(4, Math.round(own / 6)), SHADOW, 0.62);
    wheels.push(roller);
  }
  return { wheels, shade };
}

const ROLLERS = [
  [0.088, 1.98],
  [0.05, 0.9],
  [0.115, 1.75],
] as const;

// The paper as it is threaded through a press: down the near side of the first wheel, then through every point where two wheels touch, on
// the left of one and on the right of the next, and out at the foot of the window.
function threadPaper(train: Wheel[], height: number): string {
  const [first] = train;
  const last = train[train.length - 1];
  const lean = 0.62;
  const start = { x: first.x - first.radius * Math.cos(lean), y: first.y - first.radius * Math.sin(lean) };
  const above = start.y + 30;
  const bends = train.slice(1).map((wheel, index) => {
    const before = train[index];
    const share = before.radius / (before.radius + wheel.radius);
    return along(before.radius, before.way === -1, `${short(before.x + (wheel.x - before.x) * share)} ${short(before.y + (wheel.y - before.y) * share)}`);
  });
  return `M${short(start.x + Math.tan(lean) * above)} -30L${short(start.x)} ${short(start.y)}${bends.join('')}${along(last.radius, last.way === -1, at(last.radius, 0, last.x, last.y))}V${short(height + 20)}`;
}

// Sets the press up for a window. Beside the text it stands in the margins and never reaches into the column. Behind the text, in a narrow
// window, only its three largest wheels are left, and no line runs through the words.
export function pressFor(room: Room): Press {
  const beside = room.margin >= ROOM_ENOUGH;
  const size = room.height * 0.0098;
  const edge = beside ? Math.min(room.margin * 0.88, TEETH.gear * size * 0.85) : Math.min(room.width * 0.29, 150);
  const gears = gearPair(room, edge, size);
  const train = rollerTrain(room, edge, beside ? ROLLERS : []);
  const wheels = [...gears.wheels, ...train.wheels];
  return {
    wheels,
    shade: gears.shade + train.shade,
    axes: wheels.map(({ x, y, radius }) => `M${short(x - radius * 1.1)} ${short(y)}h${short(radius * 2.2)}M${short(x)} ${short(y - radius * 1.1)}v${short(radius * 2.2)}`).join(''),
    paper: beside ? threadPaper(train.wheels, room.height) : '',
    beside,
    // A third of the way from one tooth to the next. Past a half, teeth seem to flicker or to run backwards.
    topStep: (Math.PI * size) / 3,
  };
}

// The angle of a wheel in radians once the paper has travelled this many pixels.
export function angleOf(wheel: Pick<Wheel, 'turn' | 'way' | 'radius'>, travel: number): number {
  return wheel.turn + (wheel.way * travel) / wheel.radius;
}

// How firmly the page takes the wheels along; higher is firmer.
const GRIP = 9;

// The speed of the rims a moment later, in pixels a second. They take up the speed of the page and lose it again as heavy wheels do, so a
// jump to the end of a page is only a nudge to them. A slow frame lowers the limit, so that no frame carries a rim further than
// `topStep`; a fast screen does not raise it above that of sixty frames a second.
export function nextSpeed(speed: number, moved: number, seconds: number, topStep: number): number {
  const limit = topStep / Math.max(seconds, 1 / 60);
  const held = (value: number) => Math.min(limit, Math.max(-limit, value));
  const next = held(speed + (held(moved / seconds) - speed) * (1 - Math.exp(-seconds * GRIP)));
  return moved === 0 && Math.abs(next) < 2 ? 0 : next;
}
