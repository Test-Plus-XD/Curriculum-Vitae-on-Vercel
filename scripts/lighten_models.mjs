// Makes a lighter copy of a packed scan in public/models, for screens that could not show the difference (readymade/detail.ts chooses).
//
//     node scripts/lighten_models.mjs <folder with meshoptimizer installed> <model>=<share of its triangles to keep>[,<folder with smaller pictures>] …
//     node scripts/lighten_models.mjs C:/tmp/tools marble_bust_01=0.35,C:/tmp/pictures wooden_spoon=0.35
//
// The copy goes to public/models/light/. For each picture it takes the smaller version from the given folder (marble_bust_01_diff.jpg), or else the
// one that an earlier copy has, or else that of the full scan; delete the earlier copy to begin afresh. Each mesh is reduced to the given share, or as far as its outline allows: no point may stray by
// more than half a per cent of the object's size. Normals and texture coordinates are then kept in small integers, which three.js reads without
// a decoder (KHR_mesh_quantization); positions stay as they are, because the scenes measure them. The names and the nodes of a model do not
// change. Not for a model with a skeleton.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collector, readGlb, readNumbers, readPicture, writeGlb } from './glb.mjs';

// The farthest that a simplified surface may lie from the scan, as a share of the object's size.
const TOLERANCE = 0.005;
// How much a change of the surface's direction counts beside a change of its place.
const NORMAL_WEIGHT = 0.6;
const FLOAT = 5126;
const BYTE = 5120;
const UNSIGNED_SHORT = 5123;

const [, , tools, ...orders] = process.argv;
const { MeshoptSimplifier } = await import(pathToFileURL(resolve(tools, 'node_modules/meshoptimizer/index.js')).href);
await MeshoptSimplifier.ready;

for (const order of orders) {
  const [name, wish] = order.split('=');
  const [share, pictures] = wish.split(',');
  const { gltf, bin } = readGlb(join('public/models', `${name}.glb`));
  const copy = join('public/models/light', `${name}.glb`);
  const earlier = existsSync(copy) ? readGlb(copy) : undefined;
  const pack = collector();
  let before = 0;
  let after = 0;

  for (const primitive of gltf.meshes.flatMap((mesh) => mesh.primitives)) {
    const { POSITION, NORMAL, TEXCOORD_0 } = primitive.attributes;
    const [positions, normals, places, triangles] = [POSITION, NORMAL, TEXCOORD_0, primitive.indices].map((index) => readNumbers(gltf, bin, index));
    const wanted = Math.floor((triangles.length * Number(share)) / 3) * 3;
    const [kept] = MeshoptSimplifier.simplifyWithAttributes(triangles, positions, 3, normals, 3, Array(3).fill(NORMAL_WEIGHT), null, wanted, TOLERANCE);
    before += triangles.length / 3;
    after += kept.length / 3;

    // The corners that are still used, in the order in which the triangles use them.
    const seats = new Map();
    const indices = Uint16Array.from(kept, (corner) => seats.get(corner) ?? seats.set(corner, seats.size).get(corner));
    if (seats.size > 65535) throw new Error(`${name}: too many corners for a short index`);
    const corners = [...seats.keys()];
    const count = corners.length;
    const newPositions = Float32Array.from(corners.flatMap((corner) => [0, 1, 2].map((axis) => positions[corner * 3 + axis])));
    const newNormals = Int8Array.from(corners.flatMap((corner) => [...[0, 1, 2].map((axis) => Math.round(normals[corner * 3 + axis] * 127)), 0]));
    const flat = corners.flatMap((corner) => [places[corner * 2], places[corner * 2 + 1]]);
    const inside = flat.every((value) => value >= 0 && value <= 1);
    const column = (axis) => corners.map((corner) => positions[corner * 3 + axis]);

    primitive.indices = pack.numbers(indices, { componentType: UNSIGNED_SHORT, count: indices.length, type: 'SCALAR' }, 34963);
    primitive.attributes = {
      POSITION: pack.numbers(newPositions, { componentType: FLOAT, count, type: 'VEC3', min: [0, 1, 2].map((axis) => Math.min(...column(axis))), max: [0, 1, 2].map((axis) => Math.max(...column(axis))) }, 34962),
      NORMAL: pack.numbers(newNormals, { componentType: BYTE, normalized: true, count, type: 'VEC3' }, 34962, 4),
      TEXCOORD_0: inside
        ? pack.numbers(Uint16Array.from(flat, (value) => Math.round(value * 65535)), { componentType: UNSIGNED_SHORT, normalized: true, count, type: 'VEC2' }, 34962)
        : pack.numbers(Float32Array.from(flat), { componentType: FLOAT, count, type: 'VEC2' }, 34962),
    };
  }

  gltf.images = gltf.images?.map((image, index) => {
    const smaller = pictures && join(pictures, `${image.name}.jpg`);
    if (smaller && existsSync(smaller)) return pack.picture(readFileSync(smaller), image);
    const seat = earlier?.gltf.images?.findIndex((other) => other.name === image.name) ?? -1;
    return pack.picture(seat < 0 ? readPicture(gltf, bin, index) : readPicture(earlier.gltf, earlier.bin, seat), image);
  });
  const extension = 'KHR_mesh_quantization';
  gltf.accessors = pack.accessors;
  gltf.bufferViews = pack.bufferViews;
  gltf.extensionsUsed = [...new Set([...(gltf.extensionsUsed ?? []), extension])];
  gltf.extensionsRequired = [...new Set([...(gltf.extensionsRequired ?? []), extension])];
  writeGlb(copy, gltf, pack.bytes());
  console.log(`${name.padEnd(30)} ${before} → ${after} triangles, ${Math.round(readFileSync(copy).length / 1024)} KB`);
}
