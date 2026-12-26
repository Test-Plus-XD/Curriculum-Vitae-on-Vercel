// The found objects on the mobile: everyday things, scanned and released CC0 on Poly Haven (see
// ../../public/models/CREDITS.txt). Each one hangs from a string and turns a little to either side.
export type ObjetKey = 'hammer' | 'spoon' | 'stapler' | 'clock';

export interface FoundObject {
  // Message key under `objets.names`.
  key: ObjetKey;
  // Model folder in /public/models.
  model: string;
  // Longest side, in world units, before the spot's scale.
  size: number;
  // The side from which one knows it at once, as a turn about its string (radians). It always comes back to this side.
  face: number;
  // Turn applied before the object is measured and hung, so it reads well from the camera.
  turn: [number, number, number];
  // Parts of the scan that lie beside the object and are left out.
  loose?: string[];
}

// Catalogue order, left to right. The layouts in scene.ts are indexed by this array.
export const FOUND_OBJECTS: FoundObject[] = [
  // The hammer scans upright, head up: it hangs like a plumb bob, cocked a little off the vertical.
  { key: 'hammer', model: 'cross_pein_hammer', size: 2.0, face: 0, turn: [0, 0, 0.14] },
  // The spoon scans lying along Z; turned upright it hangs from the end of its handle.
  { key: 'spoon', model: 'wooden_spoon', size: 2.25, face: 0.1, turn: [Math.PI / 2, 0, 0] },
  // The stapler scans lying flat; it leans towards the reader, so that one sees its back and its side.
  { key: 'stapler', model: 'vintage_stapler', size: 1.95, face: -0.35, turn: [0.55, 0, 0.1], loose: ['vintage_stapler_staple_single', 'vintage_stapler_staples'] },
  // The clock scans facing the reader. Turned a little, it shows its dial and its two earpieces.
  { key: 'clock', model: 'vintage_telephone_wall_clock', size: 1.8, face: -0.1, turn: [0, 0, 0] },
];
