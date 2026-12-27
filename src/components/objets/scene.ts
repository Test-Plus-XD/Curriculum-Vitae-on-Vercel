import { Box3, Group, Mesh, Raycaster, Vector3, type Object3D } from 'three';
import { gsap } from '@/lib/gsap';
import { eachMaterial, loadScan, measure } from '../readymade/assets';
import type { Stage } from '../readymade/stage';
import { FOUND_OBJECTS, type FoundObject } from './objects';
import { NARROW_STAGE } from './rig';

// Where one object hangs: the string takes hold of the object at this point, in world units.
interface Spot {
  x: number;
  y: number;
  z: number;
  // Scale multiplier on the object's catalogue size.
  scale: number;
}

// The wide composition: four objects spread along the wire with staggered heights and depths, so the mobile
// reads as a mobile rather than a row of specimens.
const WIDE: Spot[] = [
  { x: -3.15, y: 1.15, z: 0.35, scale: 0.95 },
  { x: -1.05, y: 0.35, z: -0.6, scale: 1 },
  { x: 1.15, y: 0.95, z: 0.45, scale: 1 },
  { x: 3.05, y: 0.3, z: -0.3, scale: 1 },
];

// Phones and zoomed pages: the stage is taller and narrower, so the prints hang deeper — long strings, four
// different heights — and run a little larger. They fill the mobile stage instead of huddling under the wire.
const NARROW: Spot[] = [
  { x: -1.95, y: 0.75, z: 0.3, scale: 1.02 },
  { x: -0.65, y: -0.35, z: -0.45, scale: 1.08 },
  { x: 0.7, y: 0.55, z: 0.35, scale: 1.04 },
  { x: 2, y: -0.5, z: -0.25, scale: 1 },
];

// A narrow stage has the composition for phones, a wider one the spread one.
function spotsFor(width: number): readonly Spot[] {
  return width < NARROW_STAGE ? NARROW : WIDE;
}

// Camera distance and focus height that frame the chosen composition in the current stage box.
interface Framing {
  z: number;
  lookY: number;
}

// How much room the picture leaves above the highest object, for the wire and its tags, and below the lowest one, for the swing
// and the slipped red plate. In world units, as the objects' sizes are.
const HEADROOM = 0.72;
const FOOTROOM = 0.24;

// Frames everything that hangs: as wide as the stage allows, and never so close that the lowest object leaves it. An object hangs
// down from its spot by its whole height, and turning it shows its widest side.
function frameFor(stage: Stage, hung: readonly Hung[]): Framing {
  const tan = Math.tan((stage.camera.fov * Math.PI) / 360);
  const aspect = Math.max(0.25, stage.width / stage.height);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let nearZ = -Infinity;
  for (const { spot, unit, above, below, breadth } of hung) {
    const scale = unit * spot.scale;
    minX = Math.min(minX, spot.x - (breadth * scale) / 2);
    maxX = Math.max(maxX, spot.x + (breadth * scale) / 2);
    minY = Math.min(minY, spot.y - below * scale);
    maxY = Math.max(maxY, spot.y + above * scale);
    nearZ = Math.max(nearZ, spot.z);
  }
  const z = Math.max((maxX - minX) / (2 * tan * aspect) + nearZ, (maxY - minY + HEADROOM + FOOTROOM) / (2 * tan) + nearZ, 3.4);
  return { z, lookY: minY - FOOTROOM + z * tan };
}

// Where a string takes hold of an object: straight above its middle, on its real surface. The top of the box around a tilted
// object is often only air. An object that is open in the middle is held by its highest point.
function gripOf(object: Object3D, box: Box3, centre: Vector3): Vector3 {
  const down = new Raycaster(new Vector3(centre.x, box.max.y + 1, centre.z), new Vector3(0, -1, 0));
  const surface = down.intersectObject(object, true)[0]?.point;
  if (surface && surface.y > centre.y) return surface.clone();
  const highest = new Vector3(centre.x, -Infinity, centre.z);
  const corner = new Vector3();
  object.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const corners = part.geometry.getAttribute('position');
    for (let index = 0; index < corners.count; index += 1) {
      corner.fromBufferAttribute(corners, index).applyMatrix4(part.matrixWorld);
      if (corner.y > highest.y) highest.copy(corner);
    }
  });
  return highest;
}

interface Hung {
  spec: FoundObject;
  // Index in FOUND_OBJECTS, so each composition picks the right spot even if a model failed to load.
  index: number;
  // At the string: pendulum swing.
  hang: Group;
  // Inside the hang: the turn about the string.
  spin: Group;
  // The print itself, scaled from the object's measured bounds.
  body: Group;
  // Catalogue size divided by the object's longest measured side (scale before the spot multiplier).
  unit: number;
  // The point that the string holds, how far the object reaches above and below it, and its widest side; all before scaling.
  grip: Vector3;
  above: number;
  below: number;
  breadth: number;
  spot: Spot;
  // How far above its place it still is, in world units, while it is let down.
  lift: { height: number };
  phase: number;
  // Damped springs set off by a tap, each an angle and its velocity: the swing of the pendulum, and the twist of the string, which turns
  // the object back to its known side.
  push: { angle: number; vel: number };
  twist: { angle: number; vel: number };
}

// How far an object turns by itself to either side of its known one, in radians.
const IDLE_TURN = 0.42;

export interface ObjetsPiece {
  // Number of objects actually hung (a failed model is left out).
  count: number;
  // Re-frame the mobile after the stage resizes (browser zoom, rotation); re-hangs on a composition change.
  layout(): void;
  update(time: number, dt: number): void;
  // Pointer position over the stage, -1…1 on both axes (mouse and pen only).
  look(x: number, y: number): void;
  // Scroll progress of the figure through the viewport (0…1).
  scroll(progress: number): void;
  // A breath of wind, on arrival and at every tap, sets the prints swinging and twirls them on their strings.
  gust(): void;
  // Pulls everything up out of the stage; and lets it all down on its strings again, one after the other, into the wind.
  raise(): void;
  letDown(): void;
  // Where object `index` hangs, in CSS px inside the stage.
  anchor(index: number, out: { x: number; y: number }): void;
}

const V = new Vector3();

// Objets trouvés: four everyday objects hung from a wire, printed through the readymade halftone pass so
// they arrive as cut-out newspaper photographs rather than as 3D renders. They turn a little, swing on their
// strings, and lean when the pointer moves across the stage.
//
// Two compositions share the same prints: a wide one for the hero's left column, and a deeper phone one for
// small screens and zoomed pages. The camera frames whichever composition is in use from the measured stage
// box, and the prints are re-hung when a resize crosses the breakpoint, so browser zoom behaves like a phone.
export async function buildObjets(stage: Stage): Promise<() => ObjetsPiece> {
  let currentSpots = spotsFor(stage.width);
  const settled = await Promise.allSettled(
    FOUND_OBJECTS.map(async (spec, index) => ({
      spec,
      index,
      spot: currentSpots[index] ?? currentSpots[currentSpots.length - 1],
      object: await loadScan(spec.model),
    })),
  );
  const loaded = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  // One missing asset is survivable (its string is hidden); an empty mobile is not.
  if (loaded.length < 2) throw new Error('objets: no models could be loaded');

  const hung: Hung[] = [];
  for (const { spec, index, spot, object } of loaded) {
    for (const name of spec.loose ?? []) object.getObjectByName(name)?.removeFromParent();
    eachMaterial(object, (m) => {
      m.envMapIntensity = 0.62;
      // Pull the warm cast of old wood and brass towards newsprint: less of the red plate, more of the
      // black screen, so the silhouettes stay legible at this size.
      m.color.setRGB(0.9, 0.96, 1.02);
    });
    // Turn the scan to its hanging pose first, so the measured top is the point the string holds.
    object.rotation.set(...spec.turn);
    object.updateMatrixWorld(true);
    const { box, size, centre } = measure(object);
    const unit = spec.size / Math.max(size.x, size.y, size.z, 0.001);
    const s = unit * spot.scale;
    const grip = gripOf(object, box, centre);
    const hang = new Group();
    hang.position.set(spot.x, spot.y, spot.z);
    const spin = new Group();
    const body = new Group();
    body.scale.setScalar(s);
    // The place where the string holds it becomes the hanging point, so the pendulum pivots there.
    body.position.set(-grip.x * s, -grip.y * s, -grip.z * s);
    body.add(object);
    spin.add(body);
    hang.add(spin);
    stage.root.add(hang);
    hung.push({
      spec,
      index,
      hang,
      spin,
      body,
      unit,
      grip,
      above: box.max.y - grip.y,
      below: grip.y - box.min.y,
      breadth: Math.max(size.x, size.z),
      spot,
      lift: { height: 0 },
      phase: index * 1.73,
      push: { angle: 0, vel: 0 },
      twist: { angle: 0, vel: 0 },
    });
  }

  let framing = frameFor(stage, hung);

  const applyCamera = () => {
    stage.camera.position.set(0, framing.lookY + 0.15, framing.z);
    stage.camera.lookAt(0, framing.lookY, 0);
    stage.camera.updateMatrixWorld();
  };
  applyCamera();

  // Re-hang one print on a spot: position, scale and the offset the string holds it by.
  const place = (h: Hung, spot: Spot) => {
    h.spot = spot;
    h.hang.position.set(spot.x, spot.y, spot.z);
    const s = h.unit * spot.scale;
    h.body.scale.setScalar(s);
    h.body.position.set(-h.grip.x * s, -h.grip.y * s, -h.grip.z * s);
  };

  // Everything animated is created inside this factory, which the canvas calls inside its useGSAP
  // context: reverting that context clears every tween without leaving the scene mid-gesture.
  return () => {
    const look = { x: 0, y: 0 };
    // Where the scroll is, and where the mobile has followed it to. It starts in the middle, in the pose of the baked prints.
    const scrolled = { p: 0.5, shown: 0.5 };
    const lookX = gsap.quickTo(look, 'x', { duration: 1.1, ease: 'power3' });
    const lookY = gsap.quickTo(look, 'y', { duration: 1.1, ease: 'power3' });

    const piece: ObjetsPiece = {
      count: hung.length,
      layout() {
        // The stage has already been resized: re-frame, and re-hang only if the composition itself changed.
        const next = spotsFor(stage.width);
        if (next !== currentSpots) {
          currentSpots = next;
          hung.forEach((h) => place(h, next[h.index] ?? next[next.length - 1]));
        }
        framing = frameFor(stage, hung);
        applyCamera();
      },
      update(time, dt) {
        scrolled.shown += (scrolled.p - scrolled.shown) * (1 - Math.exp(-dt * 3));
        const sway = (scrolled.shown - 0.5) * 0.5;
        // Keep the pointer parallax and scroll sway feeling the same at every camera distance.
        const depth = framing.z / 8.6;
        stage.camera.position.x = look.x * 0.55 * depth + sway;
        stage.camera.position.y = framing.lookY + 0.15 + look.y * 0.3 * depth;
        stage.camera.lookAt(0, framing.lookY, 0);
        stage.camera.updateMatrixWorld();
        for (const h of hung) {
          h.hang.position.y = h.spot.y + h.lift.height;
          // A tap arrives as two damped springs: the print swings, and it twirls until its string has turned it back.
          h.push.vel += (-28 * h.push.angle - 3.4 * h.push.vel) * dt;
          h.push.angle += h.push.vel * dt;
          h.twist.vel += (-2.2 * h.twist.angle - 0.9 * h.twist.vel) * dt;
          h.twist.angle += h.twist.vel * dt;
          h.hang.rotation.z = h.push.angle + Math.sin(time * 0.42 + h.phase) * 0.045 + sway * 0.06;
          h.hang.rotation.x = Math.sin(time * 0.33 + h.phase * 1.7) * 0.02;
          h.spin.rotation.y = h.spec.face + Math.sin(time * 0.24 + h.phase) * IDLE_TURN + h.twist.angle;
        }
      },
      look(x, y) {
        lookX(x);
        lookY(y);
      },
      scroll(progress) {
        scrolled.p = progress;
      },
      gust() {
        hung.forEach((h, i) => {
          const dir = i % 2 ? -1 : 1;
          h.push.vel += dir * (1.5 + (i % 3) * 0.35);
          h.twist.vel += dir * 3.4;
        });
      },
      raise() {
        for (const h of hung) h.lift.height = framing.z;
      },
      letDown() {
        hung.forEach((h, index) => gsap.to(h.lift, { height: 0, duration: 0.9, delay: index * 0.12, ease: 'back.out(1.2)' }));
        gsap.delayedCall(0.5, piece.gust);
      },
      anchor(index, out) {
        const h = hung[index];
        if (!h) return;
        h.hang.updateWorldMatrix(true, false);
        h.hang.getWorldPosition(V);
        V.project(stage.camera);
        out.x = (V.x * 0.5 + 0.5) * stage.width;
        out.y = (-V.y * 0.5 + 0.5) * stage.height;
      },
    };
    return piece;
  };
}
