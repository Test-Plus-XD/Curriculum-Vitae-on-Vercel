import {
  BoxGeometry,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Camera,
  type Material,
  type Object3D,
  type WebGLRenderer,
} from 'three';

// The "photomontage print" pass. The 3D scene is rendered off-screen, then redrawn as if it had been cut out
// of a two-colour newspaper photograph and pasted on the page:
//
// - tones are printed in even black ink, and red surfaces in red, as in a good magazine photograph. In the light the dots of the
//   screen are only a gentle swell in the middle tones, so that lettering stays easy to read;
// - where the light does not reach, the tone breaks up into crisp dots, which close into solid ink where it is darkest: that is
//   how a newspaper prints a shadow;
// - a paper margin follows the silhouette with a wandering, hand-cut edge;
// - a red halftone "shadow" sits under the cut-out, offset like a misregistered plate;
// - where the things stand on a sheet of paper (`sheet`), the shadow that the lamp throws on it is printed in crisp dots of black ink.
//
// A shadow and a dark colour look the same in a finished picture. So the materials of the scene do not hand over their colours, but
// what the printer has to know: the tone, how much of it is red, and how much light falls on it, whatever its own colour is.
//
// Colours are plain sRGB (the pass writes straight to the canvas). The style sheet dims the whole canvas at night.

export interface PrintOptions {
  // Halftone cell, CSS px.
  cell: number;
  // How strongly the ink swells and fades with the soft dots (0 = not at all).
  dots: number;
  // Width of the paper margin around the cut-out, CSS px.
  margin: number;
  // Offset of the red shadow plate, CSS px (x right, y down).
  shadow: [number, number];
  // Strength of the red shadow plate (0–1).
  shadowStrength: number;
  // Tone curve: values below `black` print solid, above `white` print paper.
  black: number;
  white: number;
  // >1 darkens the mid-tones (more ink), <1 lightens them.
  gamma: number;
  // Seed for the hand-cut edge.
  seed: number;
  // Whether the things stand on a sheet that takes their shadows (see `PrintPass.sheet`). Such a stage may fill the window, so the pass then
  // leaves out the work wherever nothing stands.
  sheet: boolean;
}

const DEFAULTS: PrintOptions = {
  cell: 3.8,
  dots: 0.2,
  margin: 7,
  shadow: [9, 11],
  shadowStrength: 0.55,
  black: 0.09,
  white: 0.9,
  gamma: 1.3,
  seed: 1.7,
  sheet: false,
};

// Hex colour to raw sRGB components (no colour management: the pass writes display values).
function rgb(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  return new Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

// What a material writes instead of its colour, premultiplied by its coverage like any colour: the tone in red, the share of red ink in
// green, and half the light in blue. The sheet covers nothing, and writes how much of the lamp's light is kept from it in blue.
const PLATES = /* glsl */ `
  vec3 aces(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  vec3 plates(vec3 seen, vec3 own) {
    vec3 weight = vec3(0.299, 0.587, 0.114);
    vec3 c = pow(aces(seen * 1.05), vec3(1.0 / 2.2));
    // Red things print red, in the light and in the shade. Wood and brass are only warm, and in even ink they would turn pink, so they
    // print black.
    float warmth = c.r - max(c.g, c.b);
    float red = smoothstep(0.4, 0.54, warmth / max(c.r, 0.001)) * smoothstep(0.03, 0.1, warmth);
    return vec3(dot(c, weight), red, min(1.0, 0.5 * dot(seen, weight) / max(dot(own, weight), 0.05)));
  }
`;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 uTexel;
  uniform float uPx;
  uniform float uCell;
  uniform float uDots;
  uniform float uBlur;
  uniform float uMargin;
  uniform vec2 uShadow;
  uniform float uShadowStrength;
  uniform vec2 uTone;
  uniform float uGamma;
  uniform float uSeed;
  uniform float uSheet;
  uniform float uLevel;
  uniform vec3 uPaper;
  uniform vec3 uBorder;
  uniform vec3 uInk;
  uniform vec3 uRed;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  // The scene at one point, in full detail.
  vec4 look(vec2 uv) {
    return textureLod(tScene, uv, 0.0);
  }

  // Largest coverage within radius r (device px): the paper left around the subject by the scissors.
  float reach(vec2 uv, float r) {
    float m = look(uv).a;
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 0.5235988;
      vec2 d = vec2(cos(a), sin(a)) * uTexel;
      m = max(m, look(uv + d * r).a);
      // The inner ring stands between the outer points, so that thin things do not slip through.
      vec2 e = vec2(cos(a + 0.2617994), sin(a + 0.2617994)) * uTexel;
      m = max(m, look(uv + e * r * 0.55).a);
    }
    return m;
  }

  // One halftone screen: the dot for this cell, sized by ink amount (0 = paper, 1 = solid), with an edge blurred by a share of the cell.
  float screen(vec2 p, float angle, float amount, float blur) {
    float s = sin(angle);
    float c = cos(angle);
    vec2 q = mat2(c, s, -s, c) * p / uCell;
    float d = length(fract(q) - 0.5);
    float radius = sqrt(clamp(amount, 0.0, 1.0)) * 0.7071;
    float aa = 0.75 / (uCell * uPx) + blur;
    // No ink, no dot: without the step, anti-aliasing leaves a half-strength dot in every empty cell.
    return (1.0 - smoothstep(radius - aa, radius + aa, d)) * step(0.0001, amount);
  }

  // The same screen as a soft swell between -1 and 1.
  float swell(vec2 p, float angle) {
    float s = sin(angle);
    float c = cos(angle);
    vec2 q = mat2(c, s, -s, c) * p / uCell * 6.2831853;
    return 0.5 * (cos(q.x) + cos(q.y));
  }

  // How much black ink a point takes, which is less on a red thing, and how much light falls on it.
  vec2 inkAndLight(vec4 point) {
    vec3 plate = point.rgb / point.a;
    float ink = 1.0 - pow(clamp((plate.x - uTone.x) / (uTone.y - uTone.x), 0.0, 1.0), uGamma);
    return vec2(ink * (1.0 - plate.y * 0.7), plate.z * 2.0);
  }

  void main() {
    // On a sheet as large as the window most points have nothing near them, or nothing but the subject. A coarse copy of the scene tells so in
    // four looks, which saves the forty-nine that find the edge.
    bool edge = true;
    if (uSheet > 0.5) {
      vec2 stride = uTexel * exp2(uLevel);
      vec4 a = textureLod(tScene, vUv + stride, uLevel);
      vec4 b = textureLod(tScene, vUv - stride, uLevel);
      vec4 c = textureLod(tScene, vUv + vec2(stride.x, -stride.y), uLevel);
      vec4 d = textureLod(tScene, vUv + vec2(-stride.x, stride.y), uLevel);
      vec4 most = max(max(a, b), max(c, d));
      if (most.a + most.b < 0.003) {
        gl_FragColor = vec4(0.0);
        return;
      }
      edge = min(min(a.a, b.a), min(c.a, d.a)) < 0.998;
    }

    vec4 src = look(vUv);
    vec2 css = gl_FragCoord.xy / uPx;

    float margin = 1.0;
    float shadow = 0.0;
    if (edge) {
      // The scissors wander: the margin swells and narrows along the outline.
      float wobble = noise(css * 0.045 + uSeed) * 0.62 + noise(css * 0.14 - uSeed) * 0.22;
      float r = uMargin * (0.62 + wobble) * uPx;
      margin = smoothstep(0.32, 0.6, reach(vUv, r));
      vec2 shadowUv = vUv - vec2(uShadow.x, -uShadow.y) * uPx * uTexel;
      shadow = smoothstep(0.25, 0.6, reach(shadowUv, r * 1.2)) * uShadowStrength;
    }
    float inside = smoothstep(0.18, 0.82, src.a);

    vec4 point = src.a > 0.002 ? src : vec4(0.0, 0.0, 0.0, 1.0);
    float redness = point.g / point.a;
    vec2 here = inkAndLight(point);
    float ink = here.x;

    // The ink and the light of the patch that one dot stands for, and the palest point in it. Beside dark lettering on a pale ground there is
    // always something pale; in a real shadow there is not.
    vec2 around = here;
    float palest = ink;
    float count = 1.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      vec4 near = look(vUv + vec2(cos(a), sin(a)) * uCell * uPx * uTexel);
      if (near.a < 0.5) continue;
      vec2 other = inkAndLight(near);
      around += other;
      palest = min(palest, other.x);
      count += 1.0;
    }
    around /= count;
    // Shade is where little light falls (a surface that faces the lamp has about 2), where nothing is pale, and where the ink is not solid yet.
    float shade = (1.0 - smoothstep(0.75, 1.45, around.y)) * smoothstep(0.1, 0.3, palest) * (1.0 - smoothstep(0.58, 0.84, around.x));

    // Two plates on paper: red where the subject is red, black for the tones.
    vec3 col = uPaper;
    float redInk = redness * (0.6 + 0.4 * ink / (1.0 - redness * 0.7));
    col = mix(col, uRed, min(1.0, redInk * 1.3) * 0.95);
    float middle = smoothstep(0.1, 0.4, ink) * (1.0 - smoothstep(0.4, 0.85, ink));
    float even = clamp(ink + swell(css, 0.7854) * uDots * middle, 0.0, 1.0);
    // The dots of the shade are a quarter larger, and as big as the patch is dark. A paler ground stays between them, so that the photograph
    // holds together.
    float spot = smoothstep(-0.18, 0.18, swell(css / 1.25, 0.7854) - (0.5 - around.x) * 1.75);
    float dotted = mix(ink * 0.47, mix(ink, 1.0, 0.78), spot);
    col = mix(col, uInk, mix(even, dotted, shade));
    col = mix(col, uInk, smoothstep(0.12, 0.035, point.r / point.a));
    col *= 1.0 - noise(css * 0.9) * 0.05;

    vec3 border = uBorder * (1.0 - noise(css * 0.7 + 3.1) * 0.05);
    float shadowDots = screen(css + vec2(2.0, 1.0), 0.2618, shadow, uBlur);

    // Premultiplied output: subject over margin over shadow plate, and under them the shadow that the lamp throws on the sheet. Its dots are those
    // of the shade, on a thin tint that holds them together.
    float dark = uSheet * src.b * (1.0 - src.a);
    float darkInk = max(screen(css / 1.25, 0.7854, dark * 0.62, 0.0), dark * 0.16);
    vec4 outColor = vec4(uInk * darkInk, darkInk);
    outColor = mix(outColor, vec4(uRed, 1.0), shadowDots);
    outColor = mix(outColor, vec4(border, 1.0), margin);
    outColor = mix(outColor, vec4(col, 1.0), inside);
    gl_FragColor = outColor;
  }
`;

export interface PrintPass {
  // A sheet of paper of the given size that shows nothing but the shadows on it, for a pass with the option `sheet`.
  sheet(width: number, height: number): Mesh;
  setSize(width: number, height: number, pixelRatio: number): void;
  // Has the programs of both passes built in the background, for the lights and the room of this scene. They do not depend on what will stand
  // in it, so this need not wait for the models.
  begin(scene: Scene, camera: Camera): Promise<void>;
  // Brings the materials of an object into the form for which the programs were built, and has any other that they still need built as well.
  ink(object: Object3D, scene: Scene, camera: Camera): Promise<unknown>;
  render(scene: Object3D, camera: Camera): void;
  dispose(): void;
}

export function createPrintPass(renderer: WebGLRenderer, options: Partial<PrintOptions> = {}): PrintPass {
  const o = { ...DEFAULTS, ...options };
  const target = new WebGLRenderTarget(2, 2, {
    samples: 4,
    // Nobody reads how far away anything was, and bringing that out of the samples took a small graphics card nearly half of every frame.
    resolveDepthBuffer: false,
    resolveStencilBuffer: false,
    generateMipmaps: o.sheet,
    minFilter: o.sheet ? LinearMipmapLinearFilter : LinearFilter,
    magFilter: LinearFilter,
  });
  // How far from a thing the pass still has something to print, in CSS pixels: its margin at the widest, on the slipped red plate.
  const halo = o.margin * 1.8 + Math.hypot(...o.shadow);

  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      tScene: { value: target.texture },
      uTexel: { value: new Vector2(0.5, 0.5) },
      uPx: { value: 1 },
      uCell: { value: o.cell },
      uDots: { value: o.dots },
      uBlur: { value: 0.12 },
      uMargin: { value: o.margin },
      uShadow: { value: new Vector2(o.shadow[0], o.shadow[1]) },
      uShadowStrength: { value: o.shadowStrength },
      uTone: { value: new Vector2(o.black, o.white) },
      uGamma: { value: o.gamma },
      uSeed: { value: o.seed },
      uSheet: { value: Number(o.sheet) },
      uLevel: { value: 0 },
      uPaper: { value: rgb('#f6efe2') },
      uBorder: { value: rgb('#fbf7ee') },
      uInk: { value: rgb('#17120f') },
      uRed: { value: rgb('#c8231a') },
    },
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
  });

  const writePlates: Material['onBeforeCompile'] = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${PLATES}\nvoid main() {`)
      .replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = plates(outgoingLight, diffuseColor.rgb);');
  };

  /// A graphics driver takes about half a second for each program, and three.js writes a new one for every mixture of maps, sides and lights, and
  /// even for another name. The browser keeps finished programs, but knows them only by their text. So every material here is brought into one
  /// form: pictures of a single point stand in for the maps that it does not have. The first piece of a visit then builds the one program that
  /// all the others use, on whichever page they are.
  const point = (red: number, green: number, blue: number) => {
    const texture = new DataTexture(new Uint8Array([red, green, blue, 255]), 1, 1);
    texture.needsUpdate = true;
    return texture;
  };
  const white = point(255, 255, 255);
  const flat = point(128, 128, 255);
  const conform = (surface: Material) => {
    // The sheet has a program of its own (see `missing`).
    if (surface instanceof ShadowMaterial) return;
    surface.name = '';
    surface.onBeforeCompile = writePlates;
    if (!(surface instanceof MeshStandardMaterial)) return;
    surface.map ??= white;
    surface.alphaMap ??= white;
    surface.normalMap ??= flat;
    surface.roughnessMap ??= white;
    surface.metalnessMap ??= white;
    surface.alphaTest = 0.5;
    surface.side = DoubleSide;
  };
  // Even whether a shape has normals is written into the program, so the sample that it is built for has everything that the scans have.
  const sample = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  conform(sample.material);
  // Two small programs more for a stage with shadows: one draws the things as the lamp sees them, the other what of its light the sheet misses.
  const seen = new Mesh(sample.geometry, new MeshDepthMaterial({ map: white, alphaMap: white, alphaTest: 0.5, side: DoubleSide }));
  const missing = new ShadowMaterial({ blending: NoBlending, depthWrite: false });
  missing.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('vec4( color, opacity * ( 1.0 - getShadowMask() ) )', 'vec4( 0.0, 0.0, 1.0 - getShadowMask(), 0.0 )');
  };
  const blank = new Mesh(new PlaneGeometry(), missing);

  // A program depends on where it draws to, so those of the scene are built with the off-screen picture in place.
  const build = (object: Object3D, scene: Scene, camera: Camera) => {
    renderer.setRenderTarget(target);
    const built = renderer.compileAsync(object, camera, scene);
    renderer.setRenderTarget(null);
    return built;
  };

  // One triangle that covers the viewport.
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new Mesh(geometry, material);
  quad.frustumCulled = false;
  const quadScene = new Scene();
  quadScene.add(quad);
  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    sheet(width, height) {
      const paper = new Mesh(new PlaneGeometry(width, height), missing);
      paper.receiveShadow = true;
      return paper;
    },
    setSize(width, height, pixelRatio) {
      const w = Math.max(2, Math.round(width * pixelRatio));
      const h = Math.max(2, Math.round(height * pixelRatio));
      target.setSize(w, h);
      material.uniforms.uTexel.value.set(1 / w, 1 / h);
      material.uniforms.uPx.value = pixelRatio;
      // The coarse copy in which one step is at least two thirds of the halo; its four looks then reach beyond it.
      material.uniforms.uLevel.value = Math.max(0, Math.ceil(Math.log2((halo * pixelRatio) / 1.5)));
    },
    async begin(scene, camera) {
      const casting = o.sheet ? [seen, blank] : [];
      await Promise.all([...[sample, ...casting].map((part) => build(part, scene, camera)), renderer.compileAsync(quadScene, quadCamera)]);
    },
    ink(object, scene, camera) {
      object.traverse((part) => {
        if (part instanceof Mesh) ([] as Material[]).concat(part.material).forEach(conform);
      });
      return build(object, scene, camera);
    },
    render(scene, camera) {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCamera);
    },
    dispose() {
      target.dispose();
      material.dispose();
      geometry.dispose();
      sample.geometry.dispose();
      sample.material.dispose();
      seen.material.dispose();
      blank.geometry.dispose();
      missing.dispose();
      white.dispose();
      flat.dispose();
    },
  };
}
