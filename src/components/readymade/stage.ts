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
}

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  // Everything the work adds goes in here (so the stage can dispose it).
  root: Group;
  width: number;
  height: number;
  // Hangs the reflected room in the scene and has all its shaders built in the background, once the work has added everything to it. The
  // first frame drawn after this does not hold up the page.
  prepare(): Promise<void>;
  // Render one frame through the print pass.
  render(): void;
  // Measure the host again; returns true if the size changed.
  resize(): boolean;
  dispose(): void;
}

// A small Three.js stage for one readymade: transparent canvas, studio lighting with a soft room reflection
// (so metal reads as metal), and the photomontage print pass. Throws if WebGL is unavailable.
export function createStage(canvas: HTMLCanvasElement, host: HTMLElement, options: StageOptions = {}): Stage {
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
  const hemi = new HemisphereLight(0xfff1dc, 0x2a1d16, 1.1);
  const key = new DirectionalLight(0xffffff, 2.6);
  key.position.set(-4, 6, 6);
  const rim = new DirectionalLight(0xdfe8ff, 1.4);
  rim.position.set(5, 3, -6);
  scene.add(hemi, key, rim);

  scene.environmentIntensity = 0.55;

  const root = new Group();
  scene.add(root);

  const print = createPrintPass(renderer, options.print);
  let disposed = false;
  const stage: Stage = {
    renderer,
    scene,
    camera,
    root,
    width: 0,
    height: 0,
    async prepare() {
      const reflection = await roomReflection();
      // The page may have been left while the file was on its way.
      if (disposed) {
        reflection.dispose();
        return;
      }
      scene.environment = reflection;
      await print.prepare(scene, camera);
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
      root.traverse((o) => {
        const mesh = o as Mesh;
        mesh.geometry?.dispose();
        const materials = ([] as (Material | undefined)[]).concat(mesh.material as Material | Material[] | undefined);
        for (const m of materials) {
          if (!m) continue;
          for (const value of Object.values(m)) if ((value as Texture | null)?.isTexture) (value as Texture).dispose();
          m.dispose();
        }
      });
      scene.environment?.dispose();
      print.dispose();
      releaseRenderer(renderer);
    },
  };
  stage.resize();
  return stage;
}
