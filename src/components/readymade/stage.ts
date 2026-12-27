import {
  DirectionalLight,
  Group,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type Material,
  type Mesh,
  type Object3D,
  type Texture,
} from 'three';
import { densityFor } from './detail';
import { createPrintPass, type PrintOptions } from './print';
import { releaseRenderer } from './release';
import { roomReflection } from './room';

export interface StageOptions {
  fov?: number;
  print?: Partial<PrintOptions>;
  // At most this many device pixels for each CSS pixel. Without it the stage is drawn as finely as the screen shows it (see densityFor).
  maxPixelRatio?: number;
  // Has the lamp throw shadows, drawn from a picture of this many pixels across. The stage then says what the lamp shines on (`lamp.shadow.camera`).
  shadows?: number;
}

// Whatever says how large the stage is to be, in CSS pixels: an element, or anything else that knows.
export type Host = Pick<HTMLElement, 'clientWidth' | 'clientHeight'>;

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  // The studio's main light, at the upper left, and the light that comes from everywhere and fills the shade.
  lamp: DirectionalLight;
  fill: HemisphereLight;
  // Everything the work adds goes in here (so the stage can dispose it).
  root: Group;
  // A sheet of paper that shows nothing but the lamp's shadows on it, for a stage with the print option `sheet`.
  sheet(width: number, height: number): Mesh;
  width: number;
  height: number;
  // Makes everything ready to be drawn, once the work has added all its parts: their pictures go to the graphics card a few at a time, and the
  // programs, begun when the stage was made, are waited for. The first frame drawn after this does not hold up the page.
  prepare(): Promise<void>;
  // Render one frame through the print pass.
  render(): void;
  // Measure the host again; returns true if the size changed.
  resize(): boolean;
  dispose(): void;
}

// How long the page may be held up at a time while pictures go to the graphics card, in milliseconds.
const HANDFUL = 6;

// The pictures of everything that stands under an object, each once.
function picturesOf(root: Object3D): Set<Texture> {
  const pictures = new Set<Texture>();
  root.traverse((part) => {
    for (const surface of ([] as (Material | undefined)[]).concat((part as Mesh).material as Material | Material[] | undefined)) {
      for (const value of Object.values(surface ?? {})) if ((value as Texture | null)?.isTexture) pictures.add(value as Texture);
    }
  });
  return pictures;
}

// A small Three.js stage for one readymade: transparent canvas, studio lighting with a soft room reflection
// (so metal reads as metal), and the photomontage print pass. Throws if WebGL is unavailable.
export function createStage(canvas: HTMLCanvasElement, host: Host, options: StageOptions = {}): Stage {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
  // Shader compiler chatter (e.g. Direct3D precision notes) only matters while developing.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
  const touch = window.matchMedia('(pointer: coarse)').matches;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.autoClear = true;

  const scene = new Scene();
  const camera = new PerspectiveCamera(options.fov ?? 32, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  // Key from the upper left, a cool rim from behind, warm sky / dark floor: strong modelling for the halftone.
  const fill = new HemisphereLight(0xfff1dc, 0x2a1d16, 1.1);
  const lamp = new DirectionalLight(0xffffff, 2.6);
  lamp.position.set(-4, 6, 6);
  const rim = new DirectionalLight(0xdfe8ff, 1.4);
  rim.position.set(5, 3, -6);
  scene.add(fill, lamp, rim);

  // Whether a lamp throws shadows is written into the shader program, and all pieces are to share one (see print.ts). So every lamp does, but the
  // picture that this takes is drawn only where somebody asks for it.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = options.shadows !== undefined;
  lamp.castShadow = true;
  if (options.shadows) lamp.shadow.mapSize.setScalar(options.shadows);

  scene.environmentIntensity = 0.55;

  const root = new Group();
  scene.add(root);

  const print = createPrintPass(renderer, options.print);
  let disposed = false;
  // The programs are the same whatever will stand on the stage, so they are begun at once, while its models are still on their way.
  const begun = roomReflection().then(async (reflection) => {
    // The page may have been left while the file was on its way.
    if (disposed) return reflection.dispose();
    scene.environment = reflection;
    await print.begin(scene, camera);
  });
  begun.catch(() => {});
  const stage: Stage = {
    renderer,
    scene,
    camera,
    lamp,
    fill,
    root,
    sheet: print.sheet,
    width: 0,
    height: 0,
    async prepare() {
      await begun;
      if (disposed) return;
      const inked = print.ink(root, scene, camera);
      let since = performance.now();
      for (const picture of picturesOf(root)) {
        renderer.initTexture(picture);
        if (performance.now() - since < HANDFUL) continue;
        await new Promise(requestAnimationFrame);
        if (disposed) return;
        since = performance.now();
      }
      await inked;
    },
    render() {
      print.render(scene, camera);
    },
    resize() {
      const w = Math.max(1, Math.round(host.clientWidth));
      const h = Math.max(1, Math.round(host.clientHeight));
      const density = Math.min(densityFor(w, h, window.devicePixelRatio || 1, touch), options.maxPixelRatio ?? Infinity);
      if (w === stage.width && h === stage.height && density === renderer.getPixelRatio()) return false;
      stage.width = w;
      stage.height = h;
      renderer.setDrawingBufferSize(w, h, density);
      print.setSize(w, h, density);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      return true;
    },
    dispose() {
      disposed = true;
      picturesOf(root).forEach((picture) => picture.dispose());
      root.traverse((part) => {
        const { geometry, material } = part as Mesh;
        geometry?.dispose();
        for (const surface of ([] as (Material | undefined)[]).concat(material)) surface?.dispose();
      });
      scene.environment?.dispose();
      lamp.dispose();
      print.dispose();
      releaseRenderer(renderer);
    },
  };
  stage.resize();
  return stage;
}
