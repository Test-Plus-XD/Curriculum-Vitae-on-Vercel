// Reads and writes the packed form of glTF, in which a model, its numbers and its pictures are one file. For pack_models and lighten_models.
import { readFileSync, writeFileSync } from 'node:fs';

const MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BINARY_CHUNK = 0x004e4942;

const FLOAT = 5126;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_INT = 5125;

// Both chunks and everything in the binary one begin at a multiple of four bytes.
const pad = (bytes, filler = 0) => Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4, filler)]);

// Opens a packed model: its description, and the bytes that this refers to.
export function readGlb(path) {
  const file = readFileSync(path);
  const length = file.readUInt32LE(12);
  const start = 20 + length;
  return { gltf: JSON.parse(file.toString('utf8', 20, start)), bin: file.subarray(start + 8, start + 8 + file.readUInt32LE(start)) };
}

// Writes a model whose bytes were collected with `collector`.
export function writeGlb(path, gltf, bytes) {
  const json = pad(Buffer.from(JSON.stringify({ ...gltf, buffers: [{ byteLength: bytes.length }] })), 0x20);
  const bin = pad(bytes);
  const head = Buffer.alloc(20);
  [MAGIC, 2, 28 + json.length + bin.length, json.length, JSON_CHUNK].forEach((value, index) => head.writeUInt32LE(value, index * 4));
  const middle = Buffer.alloc(8);
  middle.writeUInt32LE(bin.length, 0);
  middle.writeUInt32LE(BINARY_CHUNK, 4);
  writeFileSync(path, Buffer.concat([head, json, middle, bin]));
}

// Collects the numbers and the pictures of a new file. `numbers` returns the number of the new accessor, `picture` what the file says of an image.
export function collector() {
  const chunks = [];
  const bufferViews = [];
  const accessors = [];
  let length = 0;
  const add = (bytes, more = {}) => {
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...more });
    chunks.push(pad(bytes));
    length += chunks.at(-1).length;
    return bufferViews.length - 1;
  };
  return {
    bufferViews,
    accessors,
    bytes: () => Buffer.concat(chunks),
    numbers(array, accessor, target, byteStride) {
      const view = add(Buffer.from(array.buffer, array.byteOffset, array.byteLength), { target, ...(byteStride && { byteStride }) });
      accessors.push({ bufferView: view, ...accessor });
      return accessors.length - 1;
    },
    picture: (bytes, { mimeType = 'image/jpeg', name } = {}) => ({ bufferView: add(bytes), mimeType, ...(name && { name }) }),
  };
}

// The size in bytes of one row of an accessor, without any padding.
const rowOf = ({ type, componentType }) => ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 })[type] * ({ 5120: 1, 5121: 1, 5122: 2, 5123: 2 }[componentType] ?? 4);

// Copies one accessor byte for byte into a new file, without what lay between its rows. The rows of a corner's data begin at multiples of four.
export function copyNumbers(gltf, bin, index, target, into) {
  const { bufferView, byteOffset = 0, ...accessor } = gltf.accessors[index];
  const view = gltf.bufferViews[bufferView];
  const row = rowOf(accessor);
  const seat = target === 34962 ? Math.ceil(row / 4) * 4 : row;
  const rows = Buffer.alloc(seat * accessor.count);
  for (let at = 0; at < accessor.count; at += 1) bin.copy(rows, at * seat, (view.byteOffset ?? 0) + byteOffset + at * (view.byteStride ?? row), (view.byteOffset ?? 0) + byteOffset + at * (view.byteStride ?? row) + row);
  return into.numbers(rows, accessor, target, seat === row ? undefined : seat);
}

// Reads one accessor as plain numbers, one row after another.
export function readNumbers(gltf, bin, index) {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[accessor.type];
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

// The bytes of one image.
export function readPicture(gltf, bin, index) {
  const view = gltf.bufferViews[gltf.images[index].bufferView];
  return bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
}
