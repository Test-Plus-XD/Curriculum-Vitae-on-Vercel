// Works out, once, the soft room that every 3D object on the site reflects, and writes it to public/models/room.bin.
//
//     node scripts/bake_room.mjs      needs playwright-core and Microsoft Edge; run it from the repository
//
// The room is three.js's RoomEnvironment and the filter is its PMREMGenerator: a cube picture whose smaller levels are the same room
// seen in ever rougher metal. The library would do it in the visitor's browser, but the graphics driver takes more than a second to
// prepare those shaders, and the page stands still meanwhile. src/components/readymade/room.ts reads the file. It holds six faces of
// 64, 32, 16 and 8 pixels, level after level, with three bytes to a pixel: the logarithm of red, green and blue, from 2⁻⁸ to 2⁸.
// Bake it again if an update of three.js changes the room or the filter.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { chromium } from 'playwright-core';

const ROOT = process.cwd();
const ORIGIN = 'http://localhost:3198';
// An address that no server answers: every request is served from the repository. The library's sources stand in for its bundle, so that
// its room, its filter and this script share one copy.
const PAGE = '<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/src/Three.js"}}</script>';

// Runs in the browser: renders the room, filters it for each level and reads the levels back.
async function bake() {
  const THREE = await import('three');
  const { RoomEnvironment } = await import('/node_modules/three/examples/jsm/environments/RoomEnvironment.js');
  const { createCubeMaterial, createCubeRenderTarget } = await import('/node_modules/three/src/extras/CubeMapGenerator.js');
  const SIZE = 64;
  const LAST = Math.log2(SIZE) - 3;
  const renderer = new THREE.WebGLRenderer();
  const generator = new THREE.PMREMGenerator(renderer);
  generator.fromScene(new RoomEnvironment(), 0.04);
  // The generator keeps the blurred room at 256 pixels, and the materials that it filters with. They are used again here for a smaller
  // picture with fewer levels: the prints show no more than that.
  const source = generator._sourceTarget;
  const target = createCubeRenderTarget(SIZE, false, false);
  for (let level = 0; level <= LAST; level += 1) target.texture.mipmaps.push({ width: SIZE >> level, height: SIZE >> level });
  const reduce = createCubeMaterial('Reduce', { envMap: { value: source.texture } }, 'varying vec3 vWorldDirection; uniform samplerCube envMap; void main() { gl_FragColor = vec4( textureLod( envMap, normalize( vWorldDirection ), 2.0 ).rgb, 1.0 ); }');
  for (let level = 0; level <= LAST; level += 1) {
    const roughness = THREE.PMREMGenerator.lodToRoughness(level, LAST);
    let material = reduce;
    if (level === LAST) {
      material = generator._integrationMaterial;
      material.uniforms.roughness.value = roughness;
    } else if (level > 0) {
      material = generator._ggxMaterial;
      material.uniforms.roughness.value = roughness;
      material.uniforms.lodBias.value = Math.log2(source.width) + 0.5 * Math.log2(6 / (256 * roughness ** 4)) + 0.5;
    }
    generator._cubeMapGenerator.render(target, level, material);
  }
  const gl = renderer.getContext();
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  const bytes = [];
  let brightest = 0;
  for (let level = 0; level <= LAST; level += 1) {
    const size = SIZE >> level;
    const pixels = new Float32Array(size * size * 4);
    for (let face = 0; face < 6; face += 1) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, renderer.properties.get(target.texture).__webglTexture, level);
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, pixels);
      for (let channel = 0; channel < pixels.length; channel += 1) {
        if (channel % 4 === 3) continue;
        brightest = Math.max(brightest, pixels[channel]);
        bytes.push(Math.round(Math.min(1, Math.max(0, (Math.log2(Math.max(pixels[channel], 2 ** -8)) + 8) / 16)) * 255));
      }
    }
  }
  return { bytes, brightest };
}

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.route(`${ORIGIN}/**`, (route) => {
  const path = join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
  if (!existsSync(path) || !statSync(path).isFile()) return route.fulfill({ contentType: 'text/html', body: PAGE });
  return route.fulfill({ contentType: extname(path) === '.js' ? 'text/javascript' : 'application/octet-stream', body: readFileSync(path) });
});
await page.goto(`${ORIGIN}/`);
const { bytes, brightest } = await page.evaluate(bake);
await browser.close();
const packed = deflateRawSync(Buffer.from(bytes), { level: 9 });
writeFileSync(join(ROOT, 'public', 'models', 'room.bin'), packed);
console.log(`${bytes.length} bytes, packed ${packed.length}; brightest ${brightest.toFixed(1)}`);
