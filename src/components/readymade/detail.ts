/// A visitor's screen decides how much is drawn. A sharp screen, which seldom comes without the hardware to match, gets the full scans, drawn
/// pixel for pixel. Any other gets copies with about a third of the triangles, which look the same there and arrive sooner.

// What is known of a screen: its size in CSS pixels, how many device pixels each of them has, and whether its owner has asked the browser to
// save data or works with little memory.
export interface ScreenFacts {
  width: number;
  height: number;
  ratio: number;
  frugal: boolean;
}

// Device pixels along the short side from which a screen counts as sharp. 1440p and 4K monitors, good laptops and tablets lie above it, Full HD
// and nearly all phones below.
const SHARP = 1400;
// The most pixels that a stage may have. A mouse stands for a computer, a finger for a phone or a tablet, which draws on a battery.
const BUDGET = { mouse: 4_000_000, finger: 1_300_000 };

// Whether a screen can show, and its machine carry, the full scans.
export function isSharp({ width, height, ratio, frugal }: ScreenFacts): boolean {
  return !frugal && Math.min(width, height) * ratio >= SHARP;
}

// Reads the visitor's own screen. Browsers that do not tell their memory or their saving mode count as having enough.
export function readScreen(): ScreenFacts {
  const { connection, deviceMemory = 8 } = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  return { width: window.screen.width, height: window.screen.height, ratio: window.devicePixelRatio || 1, frugal: !!connection?.saveData || deviceMemory < 4 };
}

// How many device pixels to draw for one CSS pixel of a stage: as many as the screen shows, up to three, within the budget of the machine.
export function densityFor(width: number, height: number, ratio: number, touch: boolean): number {
  return Math.max(1, Math.min(ratio, 3, Math.sqrt((touch ? BUDGET.finger : BUDGET.mouse) / (width * height))));
}
