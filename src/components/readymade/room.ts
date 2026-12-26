import { CompressedCubeTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, RGBAFormat } from 'three';

/// Everything three-dimensional on the site reflects the same soft room, so that metal reads as metal. three.js can draw and filter that
/// room in the browser, but the graphics driver takes more than a second to prepare the shaders for it, and the page stands still
/// meanwhile. So scripts/bake_room.mjs has done it once, and this reads the result, which needs no shader at all.

// The largest faces of the cube in pixels, and the smallest. Each level between them shows the room in rougher metal than the last.
export const LARGEST = 64;
export const SMALLEST = 8;

// What a byte of the file stands for: light on a logarithmic scale from 2⁻⁸ to 2⁸, in the number format that the graphics card takes.
const LIGHT = Uint16Array.from({ length: 256 }, (_, byte) => DataUtils.toHalfFloat(byte ? 2 ** ((byte / 255) * 16 - 8) : 0));
const OPAQUE = DataUtils.toHalfFloat(1);

let file: Promise<Uint8Array> | undefined;

// The bytes of the file, fetched once for all the objects of a visit. A failed attempt is forgotten, so the next object tries again.
function room() {
  file ??= fetch('/models/room.bin')
    .then((response) => {
      if (!response.ok || !response.body) throw new Error(`room.bin: ${response.status}`);
      return new Response(response.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
    })
    .then((buffer) => new Uint8Array(buffer));
  file.catch(() => (file = undefined));
  return file;
}

// The room as an environment for one scene, which has to dispose of it.
export async function roomReflection() {
  const bytes = await room();
  const faces = Array.from({ length: 6 }, () => ({ width: LARGEST, height: LARGEST, mipmaps: [] as { data: Uint16Array<ArrayBuffer>; width: number; height: number }[] }));
  let next = 0;
  for (let size = LARGEST; size >= SMALLEST; size /= 2) {
    for (const face of faces) {
      const data = new Uint16Array(size * size * 4).fill(OPAQUE);
      for (let pixel = 0; pixel < data.length; pixel += 4) {
        data[pixel] = LIGHT[bytes[next]];
        data[pixel + 1] = LIGHT[bytes[next + 1]];
        data[pixel + 2] = LIGHT[bytes[next + 2]];
        next += 3;
      }
      face.mipmaps.push({ data, width: size, height: size });
    }
  }
  // Not compressed at all, but this is the one kind of cube texture that takes its levels ready-made.
  const texture = new CompressedCubeTexture(faces, RGBAFormat as never, HalfFloatType);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.colorSpace = LinearSRGBColorSpace;
  // Tells the renderer that the filtering is done, and that the faces lie as the renderer itself would have drawn them.
  Object.assign(texture, { isPMREMTexture: true, isRenderTargetTexture: true });
  texture.needsUpdate = true;
  return texture;
}
