// The things that tumble out of the sun after Sputnik: which scan, how it has to be turned so that one knows it at once, its size beside the others,
// and where it comes to float around the hand, as shares of the distance that the layout gives (right, up, and towards the viewer).
export const THINGS = [
  { model: 'cross_pein_hammer', turn: [0, 0, 0.5], size: 1.12, spot: [-1.02, -0.36, 0.3] },
  { model: 'vintage_pocket_watch', turn: [0, 0, 0], size: 0.9, spot: [0.98, 0.42, 0] },
  { model: 'round_spectacles', turn: [0.12, 0, 0], size: 1.06, spot: [0.92, -0.66, 0.45] },
  { model: 'wooden_spoon', turn: [Math.PI / 2, 0, -0.6], size: 1.16, spot: [-0.86, 0.66, 0.1] },
] as const;
export type Thing = (typeof THINGS)[number];

// The hand itself (hand.ts), the one thing that nobody has to do without.
export const HAND = 'generic_hand';
// The scans that the head is made of (readymade/works/hausmann.ts); two of them are also among the things above.
const HEAD = ['marble_bust_01', 'vintage_pocket_watch', 'measuring_tape_01', 'round_spectacles'];

// What comes to this visitor. Whoever has asked the browser to save data, or has little memory, gets the hand and the ball alone.
export const guestsFor = (frugal: boolean): readonly Thing[] => (frugal ? [] : THINGS);

// The scans that have to be sent for, the first ones first: the head is due before the hand.
export const scansFor = (frugal: boolean) => (frugal ? [HAND] : [...new Set([...HEAD, HAND, ...THINGS.map(({ model }) => model)])]);
