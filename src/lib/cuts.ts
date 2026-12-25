/// Printers' cuts: small stock pictures that a newspaper kept in the type case and dropped in wherever a word would do. The site
/// uses them as its symbols, one to a heading. Each is printed at twice the size it is meant to be seen, so that its halftone
/// stays sharp on a dense screen. How they are made: scripts/print_cuts.py. Where they come from: public/images/cuts/CREDITS.txt.

// Every cut, with its file and that file's size in pixels.
export const CUTS = {
  eye: { file: 'cuts/eye.webp', width: 322, height: 324 },
  pony: { file: 'cuts/pony.webp', width: 357, height: 199 },
  hand: { file: 'cuts/hand.webp', width: 319, height: 437 },
  'hand-down': { file: 'cuts/hand-down.webp', width: 1101, height: 1514 },
  parasol: { file: 'cuts/parasol.webp', width: 338, height: 375 },
  hammer: { file: 'press/hammer.webp', width: 166, height: 354 },
  fish: { file: 'cuts/fish.webp', width: 415, height: 188 },
  typewriter: { file: 'cuts/typewriter.webp', width: 356, height: 300 },
  scissors: { file: 'cuts/scissors.webp', width: 427, height: 211 },
  clock: { file: 'press/clock.webp', width: 243, height: 346 },
  'blade-lower': { file: 'cuts/blade-lower.webp', width: 1108, height: 547 },
  'blade-upper': { file: 'cuts/blade-upper.webp', width: 1108, height: 547 },
  horse: { file: 'cuts/horse.webp', width: 1215, height: 647 },
} as const;

export type CutName = keyof typeof CUTS;
