import { Group, Mesh, Plane, Raycaster, SphereGeometry, Vector2, Vector3, type Object3D } from 'three';
import { gsap } from '@/lib/gsap';
import { loadScan } from '../readymade/assets';
import { isSharp, readScreen } from '../readymade/detail';
import { createStage } from '../readymade/stage';
import { HEAD_HEIGHT, mechanicalHead, type Head } from '../readymade/works/hausmann';
import { HAND_LENGTH, poseHand, type Hand } from './hand';
import { LABELS as beats } from './labels';
import { BREADTH, FOV, STRAIGHT, collageFor, frameFor, passageFor, posterFor, shrinkAt, type Place, type View } from './layout';
import { RECOIL, recoil } from './recoil';
import { FINE, PLAIN, bentBar, dressedArm, found, hoop, materials, penNib, shaded, sputnik } from './solids';
import { HAND, guestsFor, type Thing } from './things';

/// Everything solid in the opening stands on one stage, as large as the window: the instrument on the poster, the head that the camera meets on its
/// way, and then the hand that tears Sputnik out of the sun, and what comes out with it. It is printed as the readymades are, in soft dots that turn
/// crisp in the shade, and one lamp lights it all and throws its shadows on the sheet, where they are printed in dots as well.
///
/// What is seen depends on nothing but the time on the timeline and on what has arrived by then, so the sequence can be held at any moment. The flat
/// paper under it is laid out by the same module and looked at by the same camera (layout.ts).

// The camera's distance from the sheet, in the scene's own units, and how much of the sheet it sees from top to bottom.
const CAMERA = 10;
const SEEN = 2 * CAMERA * Math.tan((FOV * Math.PI) / 360);
// How long somebody has to have been waited for before an entrance is worth the while, in seconds.
const ENTRANCE = 0.4;
// How the three hoops of the instrument lean once the sheet has tipped back.
const LEANS = [
  [1.2, 0.2],
  [0.75, -0.7],
  [1.35, 0.95],
];
// How the hand is turned out of its own space, so that it shows its palm with the fingers up.
const HAND_TURN = [0.18, -1.95, Math.PI] as const;
// It takes hold with its back to the viewer, and then turns half round, thumb first, to show what it has caught.
const ROUND = -Math.PI;
// How Sputnik lies in the hand: its rods stand up like the ears of a rabbit that comes out of a hat.
const HELD = -1.42;
// The grade card on the head is larger than on the page about education, because here it is seen for half a second.
const CARD = 1.5;
// How bright the lamp burns.
const LAMP = 3;

// How the three sheets are looked at at this moment.
export interface Views {
  poster: View;
  head: View;
  collage: View;
}

// Who plays. The timeline settles that as each scene begins.
export interface Cast {
  instrument: boolean;
  head: boolean;
  hand: boolean;
}

export interface OpeningSet {
  canvas: HTMLCanvasElement;
  // The window that it was built for, in CSS pixels.
  width: number;
  height: number;
  // Which of those who come later have arrived. Without the hand, a print of it has to stand in.
  here(): Omit<Cast, 'instrument'>;
  // Resolves once everything that was sent for has arrived or failed.
  complete: Promise<unknown>;
  // Places everything as it is at this moment of the timeline, looked at as the paper is.
  update(now: number, views: Views, cast: Cast): void;
  // Where the ball lies on the fingertips, in CSS pixels.
  seat(): Place;
  // Lets Sputnik fly at a place in the window (CSS pixels), heading along an angle in radians.
  fly(place: Place, heading: number): void;
  render(): void;
  dispose(): void;
}

const ease = {
  linear: (share: number) => share,
  land: gsap.parseEase('back.out(1.9)'),
  settle: gsap.parseEase('power3.out'),
  rise: gsap.parseEase('expo.out'),
  swing: gsap.parseEase('sine.inOut'),
  burst: gsap.parseEase('power2.in'),
};

// How far something that begins at `from` and takes `span` seconds has come.
const share = (now: number, from: number, span: number, curve: (share: number) => number = ease.linear) => curve(gsap.utils.clamp(0, 1, (now - from) / span));
const between = gsap.utils.interpolate as (from: number, to: number, share: number) => number;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
// The same turn by the shorter way round.
const nearest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Builds the set for a window of this size; resolves as soon as the instrument on the poster can be drawn. The head, the hand and its things
// follow by themselves. `lines` is on how many lines the name may be set. Rejects without WebGL.
export async function buildSet(lines: number, width: number, height: number): Promise<OpeningSet> {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const size = { clientWidth: width, clientHeight: height };
  const frame = frameFor(width, height);
  const poster = posterFor(frame, lines);
  const passage = passageFor(frame);
  const collage = collageFor(frame);
  const facts = readScreen();
  const sharp = isSharp(facts);
  const finish = sharp ? FINE : PLAIN;
  const stage = createStage(canvas, size, {
    fov: FOV,
    maxPixelRatio: 1.5,
    shadows: sharp ? 2048 : 1024,
    // The lamp throws real shadows here, so the red one of the readymades would only be in the way.
    print: { sheet: true, margin: 3, shadow: [0, 0], shadowStrength: 0, seed: 4.1 },
  });
  const { camera, lamp, fill, root } = stage;
  camera.position.set(0, 0, CAMERA);

  // The lamp shines on everything that the window shows, and on a little more, because the sheet will tip.
  const reach = Math.hypot(SEEN / 2, (SEEN / 2) * (frame.width / frame.height)) * 1.12;
  Object.assign(lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 30 });
  Object.assign(lamp.shadow, { radius: 3, bias: -0.0006, normalBias: 0.03 });

  const made = materials();
  // The sheets lie in the units of the layout, with their middle at the origin and y upwards. The slab with the head has no paper of its own.
  const scale = SEEN / frame.height;
  const lay = (place: Place) => new Vector3(place.x - frame.width / 2, frame.height / 2 - place.y, 0);
  const way = frame.tall ? frame.height : frame.width;
  const layTable = (paper?: { from: number; to: number }) => {
    const table = new Group();
    table.rotation.order = 'ZYX';
    root.add(table);
    if (!paper) return table;
    const [length, middle] = [paper.to - paper.from, (paper.from + paper.to) / 2];
    const sheet = frame.tall ? stage.sheet(frame.width * 2.6, length) : stage.sheet(length, frame.height * 2.6);
    if (frame.tall) sheet.position.y = -middle;
    else sheet.position.x = middle;
    table.add(sheet);
    return table;
  };
  // The paper ends where the slab begins, or the tipped sheet would cut through the head on it. Both are measured from the middle of their table.
  const { slab, end } = passage;
  const tables = {
    poster: layTable({ from: way * -1.3, to: slab.from - way / 2 }),
    head: layTable(),
    collage: layTable({ from: slab.to - end - way / 2, to: way * 1.3 }),
  };

  // ---------------------------------------------------------------- the instrument on the poster
  const instrument = new Group();
  instrument.position.copy(lay(poster.ball));
  tables.poster.add(instrument);
  const { r: radius } = poster.ball;
  const ball = new Mesh(new SphereGeometry(radius, finish.round / 2, finish.round / 4), made.lacquer);
  const ringWidth = poster.ring * BREADTH;
  const ring = new Group();
  ring.add(new Mesh(bentBar(poster.ring - ringWidth, poster.ring, ringWidth * 0.8, -336, -26, finish), made.turned));
  const hoops = poster.hoops.map((radius, index) => hoop(made, radius, poster.ring * 0.0135, 1 + (index % 2), finish));
  const nib = penNib(made, radius * 2.3, radius * 0.86);
  nib.rotation.z = -radians(poster.wedge);
  instrument.add(ball, ring, ...hoops, nib);
  shaded(instrument);
  // How high the ball comes to float above the sheet.
  const afloat = radius * 1.7;

  // ---------------------------------------------------------------- the head
  const pedestal = new Group();
  pedestal.position.copy(lay(passage.head));
  pedestal.scale.setScalar(passage.head.height / HEAD_HEIGHT);
  tables.head.add(pedestal);
  let head: Head | null = null;

  // ---------------------------------------------------------------- the hand and its world
  const { world, hole } = collage;
  // Nearer things look larger and further out, so the hand is placed and measured for where it will be seen.
  const nearer = shrinkAt(frame.height, collage.rise);
  // The ball is the middle of everything here: at first it sticks in the paper, with a little more than half of it looking out.
  const stuck = lay(hole).setZ(world.ball * 0.3);
  const shown = lay(world).multiplyScalar(nearer).setZ(collage.rise);
  const rig = new Group();
  rig.scale.setScalar(nearer);
  tables.collage.add(rig);
  const arm = new Group();
  // By this name the script that photographs the hand finds it (scripts/bake_hand.mjs).
  arm.name = 'arm';
  rig.add(arm);
  const satellite = sputnik(made, world.ball, finish);
  rig.add(satellite.body);
  shaded(rig);
  const guests: { place: Group; spec: Thing; since: number }[] = [];
  let hand: Hand | null = null;
  let clock = 0;
  let disposed = false;

  // Has something brought to the graphics card before it is let in, so that nobody notices its coming.
  const admit = async (thing: Object3D, home: Group) => {
    if (disposed) return;
    thing.visible = false;
    home.add(shaded(thing));
    await stage.prepare();
    thing.visible = true;
  };
  const bringHead = async () => {
    const built = await mechanicalHead(CARD);
    await admit(built.turn, pedestal);
    head = built;
  };
  const bringHand = async () => {
    const posed = poseHand(await loadScan(HAND), made.skin);
    const body = new Group();
    body.rotation.set(...HAND_TURN);
    body.scale.setScalar(collage.hand / HAND_LENGTH);
    const lower = dressedArm(made, finish);
    lower.applyMatrix4(posed.wrist);
    body.add(posed.skin, lower);
    // The hand is hung where it holds the ball.
    body.updateMatrix();
    body.position.copy(posed.seat).applyMatrix4(body.matrix).negate();
    await admit(body, arm);
    hand = posed;
  };
  const bring = async (spec: Thing) => {
    const place = await found(spec.model, spec.turn);
    await admit(place, rig);
    guests.push({ place, spec, since: clock });
  };

  await stage.prepare();
  // Whoever cannot come is left out.
  const complete = Promise.allSettled([...(facts.frugal ? [] : [bringHead()]), bringHand(), ...guestsFor(facts.frugal).map(bring)]);

  const flight = { flying: false, place: new Vector3(), heading: 0 };
  const light = new Vector3();
  const spot = new Vector3();
  const mouth = new Vector3();
  const ray = new Raycaster();
  const wall = new Plane(new Vector3(0, 0, 1), -collage.rise * scale);
  const pointer = new Vector2();

  // Looks at a sheet as the paper on it is looked at.
  const lookAt = (table: Group, view: View) => {
    table.position.set(view.x * scale, -view.y * scale, 0);
    table.rotation.set(-radians(view.pitch), radians(view.yaw), -radians(view.roll));
    table.scale.setScalar(scale * view.zoom);
  };
  // Puts the lamp above a sheet, `round` degrees up from the left and `up` degrees above the paper, and says how brightly it burns, and how much light
  // comes from the sky and from the room. The less there is of those, the deeper the shade; only steel needs a room, for it shows nothing else.
  const shine = (table: Group, round: number, up: number, burning: number, sky: number, room: number) => {
    const [turn, rise] = [radians(round), radians(up)];
    light.set(-Math.cos(turn) * Math.cos(rise), Math.sin(turn) * Math.cos(rise), Math.sin(rise));
    lamp.position.copy(light.applyEuler(table.rotation)).multiplyScalar(14);
    lamp.intensity = LAMP * burning;
    fill.intensity = sky;
    stage.scene.environmentIntensity = room;
  };

  const playPoster = (now: number) => {
    const at = now - beats.build;
    // The blow drives the ball up through the page, and gives the flat ring its thickness.
    const out = share(now, beats.build, 0.36, ease.land);
    const tip = share(now, beats.turn, beats.scatter - beats.turn + 0.1, ease.swing);
    ball.position.z = between(-radius * 0.7, afloat, out);
    ring.scale.z = between(0.03, 1, share(now, beats.build, 0.24, ease.land));
    ring.position.z = Math.sin(share(now, beats.build, 0.3) * Math.PI) * radius * 0.7 + tip * afloat * 0.86;
    ring.rotation.set(tip * 0.62, tip * -0.5, -at * 0.85);
    // The hoops were drawn round the ball. They leap up one after the other and lean apart.
    hoops.forEach((wire, index) => {
      const up = share(now, beats.build + index * 0.05, 0.4, ease.land);
      const [lean, roll] = LEANS[index];
      const leant = 0.25 * up + 0.75 * tip;
      wire.position.z = afloat * up;
      wire.rotation.set(lean * leant, roll * leant, at * (index % 2 ? -1.5 : 1.7));
    });
    // The pen springs back from the blow as far as the ball's edge, with the wedge that it sits on (timeline.ts).
    const angle = radians(poster.wedge);
    const back = recoil(at / RECOIL) * radius;
    nib.position.set(-Math.cos(angle) * back, Math.sin(angle) * back, 0);
    nib.scale.z = between(0.05, 1, share(now, beats.build, 0.16, ease.land));
    // The lamp comes on with a flash, and swings over the sheet.
    const swung = share(now, beats.build, beats.whip - beats.build, ease.swing);
    const flash = share(now, beats.build - 0.03, 0.09) + Math.sin(share(now, beats.build + 0.03, 0.28) * Math.PI) * 0.7;
    shine(tables.poster, between(12, 56, swung), between(30, 54, swung), flash, 0.75, 0.44);
  };

  const playHead = (now: number) => {
    if (!head) return;
    // It turns its face to the camera, looks a moment longer, and is left behind.
    const met = share(now, beats.whip, beats.head - beats.whip + 0.12, ease.settle);
    const looked = share(now, beats.head, beats.leave - beats.head);
    const left = share(now, beats.leave, beats.hand - beats.leave, ease.burst);
    head.turn.rotation.set(0.03, -1.25 + met * 1.1 + looked * 0.34 + left * 1.1, -0.04 + looked * 0.05);
    head.tick(10 + now);
    shine(tables.head, between(2, 46, looked), between(20, 38, looked), 1.05, 0.34, 0.31);
  };

  const playCollage = (now: number) => {
    // The hand rises with its fingers spread and closes them round the ball. The paper holds for a moment, and gives way all at once.
    const risen = share(now, beats.hand, beats.pull - beats.hand - 0.1, ease.rise);
    const closed = share(now, beats.pull - 0.17, 0.09, ease.swing);
    const strain = share(now, beats.pull - 0.09, 0.09, ease.swing);
    const out = share(now, beats.pull, 0.42, ease.land);
    const turned = share(now, beats.pull + 0.09, 0.36, ease.swing);
    const freed = share(now, beats.launch, 0.24, ease.settle);
    const sway = Math.sin((now - beats.pull) * 1.7) * 0.025 * out;
    rig.position.lerpVectors(stuck, shown, out);
    rig.position.z += strain * (1 - out) * world.ball * 0.35;
    rig.rotation.set(0, 0, sway + Math.sin(now * 150) * 0.03 * strain * (1 - turned) + Math.sin(turned * Math.PI) * 0.16);
    // Before it closes it hovers beside the ball, so that one sees what it is after.
    arm.position.set((1 - closed) * world.ball * 0.8, (risen - 1) * frame.height * 0.95 - (1 - closed) * world.ball * 0.75, (1 - closed) * world.ball * 0.6);
    arm.rotation.set(0, ROUND * (1 - turned), (1 - risen) * 0.3);
    hand?.open(1 - closed + freed);
    // The rest comes tumbling after it out of the hole, floats around the hand, and flies apart when Sputnik leaves.
    const apart = 1 + share(now, beats.launch, 0.3, ease.burst) * 7;
    mouth.copy(stuck).sub(rig.position).divideScalar(nearer);
    guests.forEach(({ place, spec, since }, index) => {
      const begins = Math.max(beats.pull + 0.03 + index * 0.035, since);
      const flown = share(now, begins, 0.46, ease.settle);
      const side = index % 2 ? 1 : -1;
      const [right, up, near] = spec.spot;
      spot.set(right * world.orbit.across, up * world.orbit.up, near * world.orbit.across).multiplyScalar(apart);
      spot.y += Math.sin(now * 2.1 + index * 1.9) * world.orbit.across * 0.03;
      place.position.lerpVectors(mouth, spot, flown);
      place.rotation.set(Math.sin(now * 1.3 + index) * 0.22, Math.sin(now * 1.05 + index * 1.7) * 0.6, (1 - flown) * 5 * side + Math.sin(now * 0.9 + index * 2.1) * 0.2 + (apart - 1) * 0.5 * side);
      place.scale.setScalar(Math.max(0.001, world.thing * spec.size * between(0.35, 1, flown)));
      place.visible = now >= begins && begins < beats.launch - ENTRANCE && apart < 7.9;
    });
    const { body, rods } = satellite;
    const flown = share(now, beats.launch, 0.3, ease.settle);
    // The rods spring up as soon as there is room for them.
    rods.scale.setScalar(Math.max(0.001, share(now, beats.pull + 0.08, 0.3, ease.land) * between(0.62, 1, flown)));
    body.position.set(0, 0, 0);
    body.rotation.set(0.12, (1 - turned) * -2.4, HELD);
    if (flight.flying) {
      rig.updateWorldMatrix(true, false);
      rig.worldToLocal(body.position.copy(flight.place));
      const heading = -flight.heading - rig.rotation.z - tables.collage.rotation.z;
      body.rotation.set((now - beats.launch) * 5, 0, HELD + nearest(heading - HELD) * share(now, beats.launch, 0.12, ease.swing));
    }
    body.scale.setScalar(between(1, 0.42, flown));
    // As long as the hand is close to the paper the lamp hangs low and grazes its back, which would look flat otherwise; it rises as the hand comes
    // nearer, or the shadows would reach too far. On an upright window it shines more from above, to leave the lettering beside the hand free.
    const swung = share(now, beats.hand, beats.launch - beats.hand, ease.swing);
    const raised = share(now, beats.pull - 0.06, 0.4, ease.swing);
    const [first, last] = frame.tall ? [72, 50] : [56, 30];
    shine(tables.collage, between(first, last, swung), between(17, frame.tall ? 41 : 43, raised), between(1.02, 0.92, raised), between(0.08, 0.2, raised), between(0.24, 0.46, raised));
  };

  const set: OpeningSet = {
    canvas,
    width,
    height,
    complete,
    here: () => ({ head: head !== null, hand: hand !== null }),
    update(now, views, cast) {
      clock = now;
      tables.poster.visible = cast.instrument && now < beats.head;
      tables.head.visible = cast.head && now >= beats.whip && now < beats.hand;
      tables.collage.visible = cast.hand && now >= beats.leave + 0.08;
      lookAt(tables.poster, views.poster);
      lookAt(tables.head, views.head);
      lookAt(tables.collage, views.collage);
      // The lamp belongs to whoever plays last.
      if (tables.poster.visible) playPoster(now);
      if (tables.head.visible) playHead(now);
      if (tables.collage.visible) playCollage(now);
    },
    seat() {
      root.updateMatrixWorld(true);
      satellite.body.getWorldPosition(spot).project(camera);
      return { x: (spot.x * 0.5 + 0.5) * stage.width, y: (0.5 - spot.y * 0.5) * stage.height };
    },
    fly({ x, y }, heading) {
      pointer.set((x / stage.width) * 2 - 1, 1 - (y / stage.height) * 2);
      ray.setFromCamera(pointer, camera);
      flight.flying = ray.ray.intersectPlane(wall, flight.place) !== null;
      flight.heading = heading;
    },
    render: () => stage.render(),
    dispose() {
      disposed = true;
      stage.dispose();
    },
  };
  // One frame of everything, which nobody sees, brings the shapes to the graphics card and the lamp's picture into being.
  camera.updateMatrixWorld();
  set.update(beats.turn, { poster: STRAIGHT, head: STRAIGHT, collage: STRAIGHT }, { instrument: true, head: false, hand: false });
  set.render();
  return set;
}
