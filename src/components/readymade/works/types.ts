import type { Stage } from '../stage';

export interface WorkEnv {
  locale: string;
}

// A readymade once its assets are loaded and its scene graph built (in its finished, assembled state).
export interface Piece {
  // Paused timeline in which the piece makes its entrance and is put together (built from `from` tweens, so reverting it leaves the piece
  // assembled). It is passed over if the baked print has been standing there already. Some actions take the piece apart and play it again.
  intro: gsap.core.Timeline;
  // Every frame while visible: elapsed seconds and the frame's delta in seconds.
  update(time: number, dt: number): void;
  // Pointer over the stage, -1…1 on both axes (mouse and pen only); 0, 0 when it leaves.
  look?(x: number, y: number): void;
  // Horizontal drag across the stage, in CSS px (any pointer).
  drag?(dx: number): void;
  // Scroll progress of the figure through the viewport (0…1) and the scroll velocity in px/s.
  scroll?(progress: number, velocity: number): void;
  // The figure's action: refit, spin, hammer…
  act(): void;
  // What it does by itself when it takes over from its print, if that is to be quieter than its action.
  greet?(): void;
}

// Loads assets and builds the scene graph (async, outside any GSAP context), then returns a factory that
// creates the animations. The factory runs inside the figure's GSAP context, so everything it makes is
// reverted when the figure unmounts.
export type Work = (stage: Stage, env: WorkEnv) => Promise<() => Piece>;
