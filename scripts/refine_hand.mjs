// Makes the two versions of the opening's hand from the generic hand of WebXR, which has about 2,300 triangles and shows its corners on a sharp
// screen: a fine one for public/models, and one as it was for public/models/light (readymade/detail.ts chooses).
//
//     node scripts/refine_hand.mjs <generic_hand.glb as packed by pack_models.mjs>
//
// The fine one is rounded after Loop: every triangle is cut into four, and the new corners lie on a smooth surface close to the old ones, so that both
// hands have the same size. The weights by which the joints of the skeleton move the skin are divided in the same way, so that it bends as before.
// The hand has no picture, so in the place of the texture coordinates stands how open to the light each corner is in the pose of the opening: little of
// it reaches the folds between the fingers and under them. Run this again after a change to that pose (src/components/opening/hand.ts). Normals,
// weights and the rest are kept in small integers, which three.js reads without a decoder.
import { readFileSync } from 'node:fs';
import { MeshBasicMaterial } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { poseHand } from '../src/components/opening/hand.ts';
import { collector, copyNumbers, readGlb, readNumbers, writeGlb } from './glb.mjs';

const FLOAT = 5126;
const BYTE = 5120;
const UNSIGNED_BYTE = 5121;
const UNSIGNED_SHORT = 5123;
// How many joints may move one corner.
const JOINTS = 4;
// How many ways each corner looks for something that stands in its light, and how far, in metres.
const LOOKS = 96;
const REACH = 0.045;
// What is nearer than this belongs to the corner's own surroundings.
const CLEAR = 0.0015;

// Reads the joints of every corner, which are single bytes and so not among the numbers that glb.mjs reads.
function readJoints(gltf, bin, index) {
  const { bufferView, byteOffset = 0, count } = gltf.accessors[index];
  const view = gltf.bufferViews[bufferView];
  const start = (view.byteOffset ?? 0) + byteOffset;
  const stride = view.byteStride ?? JOINTS;
  return Array.from({ length: count }, (_, row) => Array.from(bin.subarray(start + row * stride, start + row * stride + JOINTS)));
}

// Joins corners that lie on the same place, which had been parted for the sake of the texture. Each has a place and the pull of its joints.
function weld(positions, joints, weights, indices) {
  const seats = new Map();
  const corners = [];
  const seatOf = Array.from({ length: positions.length / 3 }, (_, corner) => {
    const place = [0, 1, 2].map((axis) => positions[corner * 3 + axis]);
    const key = place.map((value) => value.toFixed(6)).join();
    if (!seats.has(key)) {
      seats.set(key, corners.length);
      corners.push({ place, open: 1, pull: new Map(joints[corner].map((joint, at) => [joint, weights[corner * JOINTS + at]]).filter(([, weight]) => weight > 0)) });
    }
    return seats.get(key);
  });
  const triangles = [];
  for (let at = 0; at < indices.length; at += 3) {
    const triangle = [0, 1, 2].map((corner) => seatOf[indices[at + corner]]);
    if (new Set(triangle).size === 3) triangles.push(triangle);
  }
  return { corners, triangles };
}

// The mixture of several corners, each with its share.
function mix(parts) {
  const blend = (value) => parts.reduce((sum, [corner, share]) => sum + value(corner) * share, 0);
  const pull = new Map();
  for (const [corner, share] of parts) for (const [joint, weight] of corner.pull) pull.set(joint, (pull.get(joint) ?? 0) + weight * share);
  return { place: [0, 1, 2].map((axis) => blend(({ place }) => place[axis])), pull, open: blend(({ open }) => open) };
}

// Cuts every triangle into four and rounds the surface (Loop 1987, with Warren's weights). Each old corner moves to the middle of its surroundings.
function round({ corners, triangles }) {
  const edges = new Map();
  const neighbours = corners.map(() => new Set());
  const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  for (const triangle of triangles) {
    triangle.forEach((a, at) => {
      const b = triangle[(at + 1) % 3];
      const across = triangle[(at + 2) % 3];
      neighbours[a].add(b);
      neighbours[b].add(a);
      if (!edges.has(key(a, b))) edges.set(key(a, b), { ends: [a, b], across: [] });
      edges.get(key(a, b)).across.push(across);
    });
  }
  // Where the skin ends, at the wrist, a corner looks only along the edge.
  const rim = corners.map(() => []);
  for (const { ends: [a, b], across } of edges.values()) {
    if (across.length !== 1) continue;
    rim[a].push(b);
    rim[b].push(a);
  }
  const moved = corners.map((corner, index) => {
    if (rim[index].length === 2) return mix([[corner, 0.75], ...rim[index].map((other) => [corners[other], 0.125])]);
    const around = [...neighbours[index]];
    const share = around.length === 3 ? 3 / 16 : 3 / (8 * around.length);
    return mix([[corner, 1 - share * around.length], ...around.map((other) => [corners[other], share])]);
  });
  const middles = new Map();
  for (const [name, { ends, across }] of edges) {
    const whole = across.length === 2;
    middles.set(name, moved.push(mix([...ends.map((end) => [corners[end], whole ? 3 / 8 : 1 / 2]), ...(whole ? across.map((other) => [corners[other], 1 / 8]) : [])])) - 1);
  }
  return {
    corners: moved,
    triangles: triangles.flatMap(([a, b, c]) => {
      const [ab, bc, ca] = [middles.get(key(a, b)), middles.get(key(b, c)), middles.get(key(c, a))];
      return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]];
    }),
  };
}

// The same, but without shrinking. Rounding draws the old corners inwards, so what is rounded is pushed outwards by as much beforehand. This is done
// only once, because every further correction would make the skin wavier.
function subdivide(mesh) {
  const drawn = round(mesh).corners;
  const frame = mesh.corners.map(({ place, ...rest }, corner) => ({ ...rest, place: place.map((value, axis) => 2 * value - drawn[corner].place[axis]) }));
  return round({ ...mesh, corners: frame });
}

// The direction of the surface at every corner: the mean of the triangles that meet there, the larger ones counting for more.
function normalsOf({ corners, triangles }) {
  const sums = corners.map(() => [0, 0, 0]);
  for (const triangle of triangles) {
    const [a, b, c] = triangle.map((corner) => corners[corner].place);
    const [u, v] = [b, c].map((point) => point.map((value, axis) => value - a[axis]));
    const across = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const corner of triangle) across.forEach((value, axis) => (sums[corner][axis] += value));
  }
  return sums.map((sum) => sum.map((value) => value / (Math.hypot(...sum) || 1)));
}

// The triangles of a posed skin as plain numbers: nine for each, a corner and the two edges that leave it.
function trianglesOf({ attributes, index }) {
  const places = attributes.position.array;
  const numbers = new Float64Array(index.count * 3);
  for (let at = 0; at < index.count; at += 3) {
    const [a, b, c] = [0, 1, 2].map((corner) => index.array[at + corner] * 3);
    for (let axis = 0; axis < 3; axis += 1) numbers.set([places[a + axis], places[b + axis] - places[a + axis], places[c + axis] - places[a + axis]].map(Number), at * 3 + axis * 3);
  }
  return numbers;
}

// How open to the light each corner of a posed skin is, from 0 to 1. From every corner, looks go out in all directions of the half space above it, most of
// them straight up; one that soon meets the skin counts as dark.
function opennessOf(geometry) {
  const skin = trianglesOf(geometry);
  const [places, normals] = [geometry.attributes.position.array, geometry.attributes.normal.array];
  // Evenly spread over the half space, by the golden angle.
  const looks = Array.from({ length: LOOKS }, (_, look) => {
    const out = Math.sqrt((look + 0.5) / LOOKS);
    const angle = look * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(angle) * out, Math.sin(angle) * out, Math.sqrt(1 - out * out)];
  });
  const near = new Float64Array(skin.length);
  return Array.from({ length: places.length / 3 }, (_, corner) => {
    const [x, y, z] = [0, 1, 2].map((axis) => places[corner * 3 + axis]);
    // Only what lies within reach can stand in the light. No edge of a triangle is longer than 2 cm.
    let count = 0;
    for (let t = 0; t < skin.length; t += 9) {
      if ((skin[t] - x) ** 2 + (skin[t + 3] - y) ** 2 + (skin[t + 6] - z) ** 2 > (REACH + 0.02) ** 2) continue;
      for (let part = 0; part < 9; part += 1) near[count + part] = skin[t + part];
      count += 9;
    }
    const [nx, ny, nz] = [0, 1, 2].map((axis) => normals[corner * 3 + axis]);
    // Two directions along the surface.
    const [sx, sy] = Math.abs(nx) > 0.6 ? [0, 1] : [1, 0];
    const long = Math.hypot(nz * sy, nz * sx, nx * sy - ny * sx);
    const [ax, ay, az] = [(-nz * sy) / long, (nz * sx) / long, (nx * sy - ny * sx) / long];
    const [bx, by, bz] = [ny * az - nz * ay, nz * ax - nx * az, nx * ay - ny * ax];
    let dark = 0;
    for (const [p, q, up] of looks) {
      const dx = ax * p + bx * q + nx * up;
      const dy = ay * p + by * q + ny * up;
      const dz = az * p + bz * q + nz * up;
      let nearest = REACH;
      // Möller and Trumbore's test, written out.
      for (let t = 0; t < count; t += 9) {
        const ux = near[t + 1];
        const uy = near[t + 4];
        const uz = near[t + 7];
        const vx = near[t + 2];
        const vy = near[t + 5];
        const vz = near[t + 8];
        const hx = dy * vz - dz * vy;
        const hy = dz * vx - dx * vz;
        const hz = dx * vy - dy * vx;
        const area = ux * hx + uy * hy + uz * hz;
        if (area < 1e-14 && area > -1e-14) continue;
        const ox = x - near[t];
        const oy = y - near[t + 3];
        const oz = z - near[t + 6];
        const first = (ox * hx + oy * hy + oz * hz) / area;
        if (first < 0 || first > 1) continue;
        const qx = oy * uz - oz * uy;
        const qy = oz * ux - ox * uz;
        const qz = ox * uy - oy * ux;
        const second = (dx * qx + dy * qy + dz * qz) / area;
        if (second < 0 || first + second > 1) continue;
        const distance = (vx * qx + vy * qy + vz * qz) / area;
        if (distance > CLEAR && distance < nearest) nearest = distance;
      }
      dark += 1 - nearest / REACH;
    }
    return 1 - dark / LOOKS;
  });
}

// The skin of a hand that was written, in the pose of the opening.
async function posed(path) {
  const { buffer, byteOffset, byteLength } = readFileSync(path);
  const { scene } = await new GLTFLoader().parseAsync(buffer.slice(byteOffset, byteOffset + byteLength), '');
  return poseHand(scene, new MeshBasicMaterial()).skin.geometry;
}

// Writes a mesh over the hand that the file holds; its skeleton stays the same.
function write(path, { gltf, bin }, mesh) {
  const pack = collector();
  const count = mesh.corners.length;
  // The four joints that pull a corner most, in shares of 255 that add up.
  const pulls = mesh.corners.map(({ pull }) => {
    const strongest = [...pull].sort((a, b) => b[1] - a[1]).slice(0, JOINTS);
    const sum = strongest.reduce((total, [, weight]) => total + weight, 0);
    const shares = strongest.map(([joint, weight]) => [joint, Math.round((weight / sum) * 255)]);
    shares[0][1] += 255 - shares.reduce((total, [, share]) => total + share, 0);
    return [...shares, ...Array(JOINTS - shares.length).fill([0, 0])];
  });
  const places = mesh.corners.map(({ place }) => place);
  const end = (choose) => [0, 1, 2].map((axis) => Math.fround(choose(...places.map((place) => place[axis]))));
  const description = structuredClone(gltf);
  const [primitive] = description.meshes[0].primitives;
  primitive.attributes = {
    POSITION: pack.numbers(Float32Array.from(places.flat()), { componentType: FLOAT, count, type: 'VEC3', min: end(Math.min), max: end(Math.max) }, 34962),
    NORMAL: pack.numbers(Int8Array.from(normalsOf(mesh).flatMap((normal) => [...normal.map((value) => Math.round(value * 127)), 0])), { componentType: BYTE, normalized: true, count, type: 'VEC3' }, 34962, 4),
    JOINTS_0: pack.numbers(Uint8Array.from(pulls.flatMap((pull) => pull.map(([joint]) => joint))), { componentType: UNSIGNED_BYTE, count, type: 'VEC4' }, 34962),
    WEIGHTS_0: pack.numbers(Uint8Array.from(pulls.flatMap((pull) => pull.map(([, share]) => share))), { componentType: UNSIGNED_BYTE, normalized: true, count, type: 'VEC4' }, 34962),
  };
  primitive.attributes.TEXCOORD_0 = pack.numbers(Uint16Array.from(mesh.corners.flatMap(({ open }) => [Math.round(open * 65535), 0])), { componentType: UNSIGNED_SHORT, normalized: true, count, type: 'VEC2' }, 34962);
  primitive.indices = pack.numbers(Uint16Array.from(mesh.triangles.flat()), { componentType: UNSIGNED_SHORT, count: mesh.triangles.length * 3, type: 'SCALAR' }, 34963);
  for (const skin of description.skins) skin.inverseBindMatrices = copyNumbers(gltf, bin, skin.inverseBindMatrices, undefined, pack);
  const extension = 'KHR_mesh_quantization';
  Object.assign(description, { accessors: pack.accessors, bufferViews: pack.bufferViews, extensionsUsed: [extension], extensionsRequired: [extension] });
  writeGlb(path, description, pack.bytes());
  console.log(`${path}  ${mesh.triangles.length} triangles, ${count} corners, ${Math.round(readFileSync(path).length / 1024)} KB`);
}

const hand = readGlb(process.argv[2]);
const { attributes, indices } = hand.gltf.meshes[0].primitives[0];
const read = (index) => readNumbers(hand.gltf, hand.bin, index);
const plain = weld(read(attributes.POSITION), readJoints(hand.gltf, hand.bin, attributes.JOINTS_0), read(attributes.WEIGHTS_0), read(indices));
const LIGHT = 'public/models/light/generic_hand.glb';
// It has to be written before it can be posed, and then once more with its light. The fine one mixes that of the plain one's corners, as it does with
// everything else.
write(LIGHT, hand, plain);
opennessOf(await posed(LIGHT)).forEach((open, corner) => (plain.corners[corner].open = open));
write(LIGHT, hand, plain);
write('public/models/generic_hand.glb', hand, subdivide(plain));
