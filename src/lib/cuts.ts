/// Printers' cuts: stock pictures that a newspaper kept in the type case and dropped in wherever a word would do. The site uses them
/// as its symbols, one large one at a time. Each is printed larger than it is meant to be seen, so that its halftone stays sharp on
/// a dense screen. How they are made: scripts/print_cuts.py. Where they come from: public/images/cuts/CREDITS.txt.

// Every cut, with its file and that file's size in pixels.
export const CUTS = {
  horse: { file: 'cuts/horse.webp', width: 1215, height: 647 },
  'hand-down': { file: 'cuts/hand-down.webp', width: 1101, height: 1514 },
  'blade-lower': { file: 'cuts/blade-lower.webp', width: 1108, height: 547 },
  'blade-upper': { file: 'cuts/blade-upper.webp', width: 1108, height: 547 },
  spoon: { file: 'cuts/spoon.webp', width: 1057, height: 878 },
  locomotive: { file: 'cuts/locomotive.webp', width: 1239, height: 756 },
  toy: { file: 'cuts/toy.webp', width: 915, height: 1124 },
  cup: { file: 'cuts/cup.webp', width: 1157, height: 543 },
  knight: { file: 'cuts/knight.webp', width: 855, height: 1073 },
  eye: { file: 'cuts/eye.webp', width: 958, height: 959 },
  fish: { file: 'cuts/fish.webp', width: 1399, height: 607 },
  ear: { file: 'cuts/ear.webp', width: 840, height: 953 },
  pigeon: { file: 'cuts/pigeon.webp', width: 1119, height: 956 },
  typewriter: { file: 'cuts/typewriter.webp', width: 1142, height: 940 },
  spectacles: { file: 'cuts/spectacles.webp', width: 1235, height: 784 },
  penguin: { file: 'cuts/penguin.webp', width: 995, height: 996 },
  clock: { file: 'cuts/clock.webp', width: 762, height: 1051 },
  bust: { file: 'cuts/bust.webp', width: 577, height: 1152 },
} as const;

export type CutName = keyof typeof CUTS;
