// Packs a glTF model, which comes as a description, a file of numbers and several pictures, into one file. The site can then send for the whole
// model with one request, as soon as it knows that it will need it (readymade/ahead.ts).
//
//     node scripts/pack_models.mjs public/models <folder>/<model>.gltf …
//
// What the print does not show is left out: glass, clear coats, colours of the corners and second sets of coordinates. The names and the nodes
// of a model do not change. Its lighter copy is then made by lighten_models.mjs.
import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { collector, copyNumbers, writeGlb } from './glb.mjs';

const WANTED = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'];

const [, , target, ...models] = process.argv;
for (const model of models) {
  const gltf = JSON.parse(readFileSync(model, 'utf8'));
  const bin = readFileSync(join(dirname(model), gltf.buffers[0].uri));
  const pack = collector();
  const materials = [];
  const seats = new Map();
  // The number of a material in the new file, which has only those that something is still made of.
  const seatOf = (index) => {
    if (index === undefined) return undefined;
    if (!seats.has(index)) {
      const { extensions, ...material } = gltf.materials[index];
      seats.set(index, materials.push(material) - 1);
    }
    return seats.get(index);
  };

  for (const mesh of gltf.meshes) {
    mesh.primitives = mesh.primitives
      .filter(({ material }) => gltf.materials?.[material]?.alphaMode !== 'BLEND')
      .map(({ attributes, indices, material }) => ({
        attributes: Object.fromEntries(WANTED.filter((name) => name in attributes).map((name) => [name, copyNumbers(gltf, bin, attributes[name], 34962, pack)])),
        indices: copyNumbers(gltf, bin, indices, 34963, pack),
        ...(material !== undefined && { material: seatOf(material) }),
      }));
  }
  for (const skin of gltf.skins ?? []) if (skin.inverseBindMatrices !== undefined) skin.inverseBindMatrices = copyNumbers(gltf, bin, skin.inverseBindMatrices, undefined, pack);
  if (gltf.images) {
    gltf.images = gltf.images.map(({ uri, mimeType }) => pack.picture(readFileSync(join(dirname(model), uri)), { mimeType, name: basename(uri).replace(/\.\w+$/, '') }));
  }
  if (gltf.materials) gltf.materials = materials;
  const kept = (gltf.extensionsUsed ?? []).filter((name) => !name.startsWith('KHR_materials'));
  if (kept.length) gltf.extensionsUsed = kept;
  else delete gltf.extensionsUsed;
  Object.assign(gltf, { accessors: pack.accessors, bufferViews: pack.bufferViews });
  const packed = join(target, `${basename(model, '.gltf')}.glb`);
  writeGlb(packed, gltf, pack.bytes());
  console.log(`${packed}  ${Math.round(readFileSync(packed).length / 1024)} KB`);
}
