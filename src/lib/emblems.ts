import type { CutName } from './cuts';

/// Every project has an emblem: one object that stands for it, printed as large as a poster and hung over the edge of the page, while
/// the story runs round its outline. A picture says it once, so there is no caption to explain it. The reasons are only written here.

export interface Emblem {
  // The cut, or the parts it is put together from. The parts are printed on sheets of one size and lie one over the other.
  parts: readonly CutName[];
  // How wide it stands, in hundredths of the window, and the share of that width which hangs over the window's edge.
  width: number;
  over: number;
  // Its left outline as a CSS polygon, which the text keeps clear of. Worked out by scripts/print_cuts.py.
  contour: string;
}

export const EMBLEMS = {
  // What rice is served and eaten with.
  pourrice: {
    parts: ['spoon'],
    width: 54,
    over: 0.1,
    contour: 'polygon(86% 0%, 39% 44%, 14% 49%, 4% 59%, 1% 66%, 1% 79%, 6% 91%, 14% 100%, 100% 100%, 100% 0%)',
  },
  // Steam, and a toy: a shop for games that is modelled on another shop called Steam.
  'steam-platform': {
    parts: ['locomotive'],
    width: 57,
    over: 0.13,
    contour: 'polygon(69% 0%, 27% 4%, 25% 6%, 16% 56%, 13% 59%, 12% 66%, 0% 86%, 3% 96%, 22% 100%, 100% 100%, 100% 0%)',
  },
  // A toy that runs, for a runner that was modelled piece by piece.
  '3d-game': {
    parts: ['toy'],
    width: 38,
    over: 0.04,
    contour: 'polygon(13% 0%, 8% 11%, 3% 16%, 3% 24%, 6% 29%, 18% 31%, 23% 49%, 21% 69%, 3% 74%, 0% 89%, 10% 100%, 100% 100%, 100% 0%)',
  },
  // The milk tea of Milk Tea Mayhem.
  '2d-puzzle': {
    parts: ['cup'],
    width: 56,
    over: 0.12,
    contour: 'polygon(26% 0%, 4% 9%, 0% 19%, 3% 41%, 10% 61%, 21% 81%, 24% 94%, 28% 100%, 100% 100%, 100% 0%)',
  },
  // The one chess piece that jumps.
  '2d-chess': {
    parts: ['knight'],
    width: 38,
    over: 0.03,
    contour: 'polygon(26% 0%, 24% 6%, 15% 14%, 16% 21%, 1% 39%, 0% 54%, 8% 61%, 37% 64%, 38% 71%, 44% 79%, 36% 84%, 34% 89%, 39% 96%, 45% 100%, 100% 100%, 100% 0%)',
  },
  // Somebody has to look at every picture before a machine can.
  'ai-annotation': {
    parts: ['eye'],
    width: 43,
    over: 0.1,
    contour: 'polygon(33% 0%, 16% 11%, 7% 21%, 2% 31%, 0% 49%, 3% 66%, 11% 81%, 21% 91%, 35% 100%, 100% 100%, 100% 0%)',
  },
  // The baseline was trained to find fish and crabs in murky water.
  'yolo-object-detection': {
    parts: ['fish'],
    width: 62,
    over: 0.14,
    contour: 'polygon(40% 0%, 25% 9%, 4% 34%, 0% 51%, 2% 66%, 30% 91%, 87% 94%, 92% 100%, 100% 100%, 100% 0%)',
  },
  // Six tones: Cantonese is a language for the ear.
  vtuberx: {
    parts: ['ear'],
    width: 41,
    over: 0.06,
    contour: 'polygon(26% 0%, 9% 11%, 0% 54%, 3% 69%, 10% 79%, 37% 100%, 100% 100%, 100% 0%)',
  },
  // It carries a reply home and leaves the sending to you.
  'dsh-autoreply': {
    parts: ['pigeon'],
    width: 49,
    over: 0.1,
    contour: 'polygon(4% 0%, 0% 11%, 0% 19%, 6% 34%, 5% 46%, 14% 61%, 39% 79%, 28% 81%, 27% 84%, 29% 100%, 100% 100%, 100% 0%)',
  },
  // When the last window goes, the thread is cut.
  'quit-on-close': {
    parts: ['blade-lower', 'blade-upper'],
    width: 62,
    over: 0.1,
    contour: 'polygon(60% 0%, 60% 4%, 54% 9%, 52% 14%, 52% 31%, 43% 49%, 19% 59%, 3% 69%, 3% 79%, 15% 81%, 9% 89%, 11% 100%, 100% 100%, 100% 0%)',
  },
  // An adventure made of nothing but typed words.
  'zuul-game': {
    parts: ['typewriter'],
    width: 47,
    over: 0.08,
    contour: 'polygon(8% 0%, 0% 91%, 4% 100%, 100% 100%, 100% 0%)',
  },
  // A pair, looking at a pair. In Chinese, spectacles and packs of cards are even counted with the same word.
  'card-game': {
    parts: ['spectacles'],
    width: 57,
    over: 0.06,
    contour: 'polygon(62% 0%, 51% 11%, 51% 19%, 53% 24%, 82% 26%, 85% 31%, 77% 44%, 2% 46%, 0% 51%, 3% 64%, 19% 66%, 49% 89%, 54% 100%, 100% 100%, 100% 0%)',
  },
  // Whoever has met Linux has met its penguin.
  'linux-server': {
    parts: ['penguin'],
    width: 47,
    over: 0.03,
    contour: 'polygon(12% 0%, 0% 4%, 0% 6%, 3% 11%, 16% 16%, 56% 69%, 58% 81%, 48% 86%, 46% 89%, 48% 94%, 51% 96%, 86% 100%, 100% 100%, 100% 0%)',
  },
  // A telephone: one end asks and the other answers, on time.
  'data-comm-networking': {
    parts: ['clock'],
    width: 34,
    over: 0.02,
    contour: 'polygon(34% 0%, 14% 11%, 12% 19%, 14% 64%, 7% 66%, 0% 79%, 6% 91%, 12% 96%, 31% 100%, 100% 100%, 100% 0%)',
  },
  // Blindfolded, as Justice is.
  'computer-ethics': {
    parts: ['bust'],
    width: 27,
    over: 0.0,
    contour: 'polygon(20% 0%, 11% 6%, 3% 16%, 0% 31%, 6% 46%, 20% 51%, 23% 59%, 15% 64%, 8% 74%, 16% 84%, 11% 89%, 12% 94%, 21% 100%, 100% 100%, 100% 0%)',
  },
} as const satisfies Record<string, Emblem>;

// The first part of every emblem, which also gives the object its name.
export type EmblemCut = (typeof EMBLEMS)[keyof typeof EMBLEMS]['parts'][0];

// The emblem of a project.
export const emblemOf = (id: string): Emblem => EMBLEMS[id as keyof typeof EMBLEMS];
