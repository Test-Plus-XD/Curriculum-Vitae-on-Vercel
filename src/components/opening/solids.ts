import {
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  type Object3D,
} from 'three';
import { loadScan, measure } from '../readymade/assets';

/// The solid things of the opening. Those built here are made of numbers alone, in the units of the layout, so nothing has to be waited for; how finely
/// they are divided depends on the visitor's screen, as the detail of the scans does. All are plain standard surfaces, which the print pass brings
/// into the one form that it has a program for.

// How finely round things are divided: for a sharp screen, and for any other.
export interface Finish {
  round: number;
  tube: number;
}
export const FINE: Finish = { round: 200, tube: 14 };
export const PLAIN: Finish = { round: 112, tube: 8 };

// The grooves that a lathe leaves on a turned ring, as a map of the directions in which its surface looks: a few deep ones among many shallow ones.
function turnedGrooves() {
  const size = 128;
  const height = (place: number) => {
    const share = (place / size) * Math.PI * 2;
    return Math.sin(share * 3) * 0.5 + Math.sin(share * 11 + 1.3) * 0.22 + Math.sin(share * 23 + 0.4) * 0.12;
  };
  const bytes = new Uint8Array(size * 4);
  for (let place = 0; place < size; place += 1) {
    const slope = (height(place + 1) - height(place - 1)) * 1.1;
    const length = Math.hypot(slope, 1);
    bytes.set([128 - (slope / length) * 127, 128, 128 + (1 / length) * 127, 255], place * 4);
  }
  const map = new DataTexture(bytes, size, 1);
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// The skin of the hand, by how open to the light it is: from the folds, where little light finds its way, to the back of the hand.
function skinTones() {
  const size = 64;
  const bytes = new Uint8Array(size * 4);
  for (let place = 0; place < size; place += 1) {
    const share = Math.min(1, Math.max(0, (place / (size - 1) - 0.18) / 0.72));
    const [dark, pale] = [26, 172];
    const tone = dark + (pale - dark) * share * share * (3 - 2 * share);
    bytes.set([tone, tone * 0.975, tone * 0.93, 255], place * 4);
  }
  const map = new DataTexture(bytes, size, 1);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

// What the things are made of.
export function materials() {
  return {
    turned: new MeshStandardMaterial({ color: '#d6d0c5', metalness: 1, roughness: 0.3, normalMap: turnedGrooves() }),
    steel: new MeshStandardMaterial({ color: '#ded8cd', metalness: 1, roughness: 0.26 }),
    mirror: new MeshStandardMaterial({ color: '#e6e0d5', metalness: 1, roughness: 0.12 }),
    lacquer: new MeshStandardMaterial({ color: '#c8231a', metalness: 0, roughness: 0.2 }),
    ink: new MeshStandardMaterial({ color: '#14100d', metalness: 0, roughness: 0.6 }),
    skin: new MeshStandardMaterial({ map: skinTones(), metalness: 0, roughness: 0.58 }),
    linen: new MeshStandardMaterial({ color: '#efe9dd', metalness: 0, roughness: 0.8 }),
  };
}
export type Materials = ReturnType<typeof materials>;

// Lets a thing throw shadows and take them, with everything that it consists of.
export function shaded<T extends Object3D>(thing: T): T {
  thing.traverse((part) => {
    part.castShadow = true;
    part.receiveShadow = true;
  });
  return thing;
}

// A bar with rounded edges, bent to an arc: the thick C of steel. It lies on the sheet, from there up to `height`; the angles are in degrees.
export function bentBar(inner: number, outer: number, height: number, from: number, to: number, { round, tube }: Finish) {
  const edge = Math.min(height, outer - inner) * 0.2;
  const steps = Math.max(3, Math.round(tube / 3));
  const outline: { across: number; up: number; x: number; z: number; along: number }[] = [];
  const middles = [
    [outer - edge, height - edge],
    [inner + edge, height - edge],
    [inner + edge, edge],
    [outer - edge, edge],
  ];
  middles.forEach(([across, up], quarter) => {
    for (let step = 0; step <= steps; step += 1) {
      const angle = ((quarter + step / steps) * Math.PI) / 2;
      const [x, z] = [Math.cos(angle), Math.sin(angle)];
      const point = { across: across + edge * x, up: up + edge * z, x, z, along: 0 };
      const last = outline.at(-1);
      if (last) point.along = last.along + Math.hypot(point.across - last.across, point.up - last.up);
      outline.push(point);
    }
  });
  const [first] = outline;
  const end = outline[outline.length - 1];
  outline.push({ ...first, along: end.along + Math.hypot(first.across - end.across, first.up - end.up) });

  const places: number[] = [];
  const normals: number[] = [];
  const pictures: number[] = [];
  const index: number[] = [];
  const row = outline.length;
  for (let step = 0; step <= round; step += 1) {
    const angle = ((from + ((to - from) * step) / round) * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    for (const { across, up, x, z, along } of outline) {
      places.push(cos * across, sin * across, up);
      normals.push(cos * x, sin * x, z);
      pictures.push(along / (outer - inner), (angle * outer) / (outer - inner));
    }
    if (step === round) continue;
    for (let point = 0; point < row - 1; point += 1) {
      const [here, beyond] = [step * row + point, (step + 1) * row + point];
      index.push(here, beyond, here + 1, here + 1, beyond, beyond + 1);
    }
  }
  // The two sawn ends.
  for (const [degrees, way] of [[from, 1], [to, -1]]) {
    const angle = (degrees * Math.PI) / 180;
    const start = places.length / 3;
    for (const { across, up } of outline) {
      places.push(Math.cos(angle) * across, Math.sin(angle) * across, up);
      normals.push(Math.sin(angle) * way, -Math.cos(angle) * way, 0);
      pictures.push(0, 0);
    }
    for (let point = 1; point < row - 2; point += 1) index.push(start, start + (way > 0 ? point : point + 1), start + (way > 0 ? point + 1 : point));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(pictures, 2));
  geometry.setIndex(index);
  return geometry;
}

// A pen nib: a steel leaf, bent round the finger, with its slit and its breathing hole. The point lies at the origin, the rest to the left of it.
export function penNib({ steel, ink }: Materials, length: number, width: number): Group {
  const bend = width * 0.52;
  // How far one side reaches from the middle, from the point (0) to the end (1).
  const side = (share: number) => (width / 2) * (share < 0.58 ? (share / 0.58) ** 0.82 : 1 - ((share - 0.58) / 0.42) ** 2 * 0.2);
  const leaf = new PlaneGeometry(1, 1, 36, 16);
  const places = leaf.getAttribute('position');
  for (let corner = 0; corner < places.count; corner += 1) {
    const share = 0.5 - places.getX(corner);
    const angle = (places.getY(corner) * 2 * side(share)) / bend;
    places.setXYZ(corner, -share * length, Math.sin(angle) * bend, bend * Math.cos(angle) - bend * 0.4);
  }
  leaf.computeVertexNormals();
  const nib = new Group();
  nib.add(new Mesh(leaf, steel));
  const slit = new Mesh(new PlaneGeometry(length * 0.5, width * 0.035), ink);
  slit.position.set(-length * 0.27, 0, bend * 0.6 + 0.6);
  const hole = new Mesh(new CircleGeometry(width * 0.085, 24), ink);
  hole.position.set(-length * 0.53, 0, bend * 0.6 + 0.8);
  nib.add(slit, hole);
  return nib;
}

// A thin hoop of steel, on which `riders` small balls run at equal distances.
export function hoop({ steel, mirror }: Materials, radius: number, wire: number, riders: number, finish: Finish): Group {
  const ring = new Group();
  ring.add(new Mesh(new TorusGeometry(radius, wire, finish.tube, finish.round), steel));
  const bead = new SphereGeometry(wire * 3.4, finish.tube * 2, finish.tube);
  for (let rider = 0; rider < riders; rider += 1) {
    const ball = new Mesh(bead, mirror);
    const angle = (rider / riders) * Math.PI * 2;
    ball.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    ring.add(ball);
  }
  return ring;
}

export interface Sputnik {
  body: Group;
  // The four rods, which stay folded away until it flies. They trail behind it: it flies towards +x.
  rods: Group;
}

// Sputnik as it was: two polished halves, bolted together at a seam.
export function sputnik({ mirror, steel }: Materials, radius: number, finish: Finish): Sputnik {
  const body = new Group();
  body.add(new Mesh(new SphereGeometry(radius, finish.round / 2, finish.round / 4), mirror));
  const seam = new Group();
  seam.add(new Mesh(new TorusGeometry(radius * 1.004, radius * 0.028, finish.tube, finish.round), steel));
  const bolt = new SphereGeometry(radius * 0.036, 8, 6);
  for (let index = 0; index < 28; index += 1) {
    const angle = (index / 28) * Math.PI * 2;
    const head = new Mesh(bolt, steel);
    head.position.set(Math.cos(angle) * radius * 1.03, Math.sin(angle) * radius * 1.03, 0);
    seam.add(head);
  }
  seam.rotation.set(1.1, 0.35, 0);
  body.add(seam);
  const rods = new Group();
  const rod = new CylinderGeometry(radius * 0.03, radius * 0.055, radius * 5, 8);
  rod.rotateZ(Math.PI / 2);
  rod.translate(-radius * 2.5, 0, 0);
  for (let index = 0; index < 4; index += 1) {
    const angle = (index / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = new Mesh(rod, steel);
    arm.position.set(-radius * 0.5, Math.cos(angle) * radius * 0.7, Math.sin(angle) * radius * 0.7);
    arm.rotation.set(0, Math.sin(angle) * 0.32, -Math.cos(angle) * 0.32);
    rods.add(arm);
  }
  body.add(rods);
  return { body, rods };
}

// The arm, which the model of the hand does not have. It is dressed like the pointing hands in a printer's case: a white cuff with its button, and a
// black sleeve that leads away from the wrist along +z. In the hand's own metres.
export function dressedArm({ linen, ink, steel }: Materials, finish: Finish): Group {
  const turned = (outline: readonly (readonly [across: number, along: number])[]) => {
    const shape = new LatheGeometry(outline.map(([across, along]) => new Vector2(across, along)), finish.round / 3);
    // An arm is a little flat.
    shape.scale(1.22, 1, 0.9);
    shape.rotateX(Math.PI / 2);
    shape.computeVertexNormals();
    return shape;
  };
  const arm = new Group();
  arm.add(new Mesh(turned([[0.0235, 0.007], [0.0305, 0.004], [0.0322, 0.006], [0.0338, 0.05]]), linen));
  arm.add(new Mesh(turned([[0.029, 0.034], [0.0372, 0.031], [0.0388, 0.034], [0.0402, 0.1], [0.045, 0.3], [0.05, 0.6]]), ink));
  const button = new Mesh(new SphereGeometry(0.0036, 16, 10), steel);
  button.position.set(-0.0385, 0.006, 0.019);
  arm.add(button);
  return arm;
}

// One of the scans, in the detail that the visitor's screen can show. It stands about its own middle, and its longest side measures one.
export async function found(name: string, turn: readonly [number, number, number]): Promise<Group> {
  const scan = await loadScan(name);
  const turned = new Group();
  turned.rotation.set(...turn);
  turned.add(scan);
  const { size, centre } = measure(turned);
  turned.position.sub(centre);
  const thing = new Group();
  thing.add(turned);
  thing.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
  // The scale belongs to the thing itself, so whoever places it moves and scales a group around it.
  const place = new Group();
  place.add(thing);
  return place;
}
