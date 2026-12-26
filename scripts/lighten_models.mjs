// Makes a lighter copy of each scanned model in public/models, for screens that could not show the difference (readymade/detail.ts chooses).
//
//     node scripts/lighten_models.mjs <folder with meshoptimizer installed> <model>=<share of its triangles to keep> …
//     node scripts/lighten_models.mjs C:/tmp/tools marble_bust_01=0.35 wooden_spoon=0.35
//
// The copy goes to public/models/<model>/light/ and shares the pictures of the full scan, except those of which a smaller version already lies
// in light/textures/. Each mesh is reduced to the given share, or as far as its outline allows: no point may stray by more than half a per cent
// of the object's size. Normals and texture coordinates are then kept in small integers, which three.js reads without a decoder
// (KHR_mesh_quantization); positions stay as they are, because the scenes measure them. Colours and second sets of coordinates, which the
// print does not use, are dropped. The names and the nodes of a model do not change. Not for a model with a skeleton.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// The farthest that a simplified surface may lie from the scan, as a share of the object's size.
const TOLERANCE = 0.005;
// How much a change of the surface's direction counts beside a change of its place.
const NORMAL_WEIGHT = 0.6;
const FLOAT = 5126;
const BYTE = 5120;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_INT = 5125;

const [, , tools, ...orders] = process.argv;
const { MeshoptSimplifier } = await import(pathToFileURL(resolve(tools, 'node_modules/meshoptimizer/index.js')).href);
await MeshoptSimplifier.ready;

// Reads one accessor of a glTF file as plain numbers, one row after another.
function read(gltf, bin, index) {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
  const [size, get] = { [FLOAT]: [4, 'getFloat32'], [UNSIGNED_SHORT]: [2, 'getUint16'], [UNSIGNED_INT]: [4, 'getUint32'] }[accessor.componentType];
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const stride = view.byteStride ?? width * size;
  const data = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const numbers = accessor.componentType === FLOAT ? new Float32Array(accessor.count * width) : new Uint32Array(accessor.count * width);
  for (let row = 0; row < accessor.count; row += 1) {
    for (let column = 0; column < width; column += 1) numbers[row * width + column] = data[get](start + row * stride + column * size, true);
  }
  return numbers;
}

for (const order of orders) {
  const [name, share] = order.split('=');
  const folder = join('public/models', name);
  const gltf = JSON.parse(readFileSync(join(folder, `${name}.gltf`), 'utf8'));
  const bin = readFileSync(join(folder, gltf.buffers[0].uri));
  const chunks = [];
  const views = [];
  const accessors = [];
  let length = 0;
  let before = 0;
  let after = 0;

  // Puts one array of numbers into the new file and returns the number of its accessor.
  const write = (array, accessor, target, byteStride) => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]);
    views.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, target, ...(byteStride && { byteStride }) });
    accessors.push({ bufferView: views.length - 1, ...accessor });
    chunks.push(padded);
    length += padded.length;
    return accessors.length - 1;
  };

  for (const primitive of gltf.meshes.flatMap((mesh) => mesh.primitives)) {
    const { POSITION, NORMAL, TEXCOORD_0 } = primitive.attributes;
    const [positions, normals, places, triangles] = [POSITION, NORMAL, TEXCOORD_0, primitive.indices].map((index) => read(gltf, bin, index));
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

    primitive.indices = write(indices, { componentType: UNSIGNED_SHORT, count: indices.length, type: 'SCALAR' }, 34963);
    primitive.attributes = {
      POSITION: write(newPositions, { componentType: FLOAT, count, type: 'VEC3', min: [0, 1, 2].map((axis) => Math.min(...column(axis))), max: [0, 1, 2].map((axis) => Math.max(...column(axis))) }, 34962),
      NORMAL: write(newNormals, { componentType: BYTE, normalized: true, count, type: 'VEC3' }, 34962, 4),
      TEXCOORD_0: inside
        ? write(Uint16Array.from(flat, (value) => Math.round(value * 65535)), { componentType: UNSIGNED_SHORT, normalized: true, count, type: 'VEC2' }, 34962)
        : write(Float32Array.from(flat), { componentType: FLOAT, count, type: 'VEC2' }, 34962),
    };
  }

  const extension = 'KHR_mesh_quantization';
  gltf.accessors = accessors;
  gltf.bufferViews = views;
  gltf.buffers = [{ uri: gltf.buffers[0].uri, byteLength: length }];
  gltf.extensionsUsed = [...new Set([...(gltf.extensionsUsed ?? []), extension])];
  gltf.extensionsRequired = [...new Set([...(gltf.extensionsRequired ?? []), extension])];
  const light = join(folder, 'light');
  for (const image of gltf.images ?? []) if (!existsSync(join(light, image.uri))) image.uri = `../${image.uri}`;
  mkdirSync(light, { recursive: true });
  writeFileSync(join(light, gltf.buffers[0].uri), Buffer.concat(chunks));
  writeFileSync(join(light, `${name}.gltf`), JSON.stringify(gltf));
  console.log(`${name.padEnd(30)} ${before} → ${after} triangles, ${Math.round(bin.length / 1024)} → ${Math.round(length / 1024)} KB`);
}
