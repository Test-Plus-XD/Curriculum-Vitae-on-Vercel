/// Between some views of the site there is nothing to read: the letters fly off the poster before the CV has arrived, and the results leave
/// while the courses are still coming in. A visitor who stops there is taken on to the next view, or back to the last one if that is where they
/// were going. This module only decides where to; `useGlide` watches the scroll and moves the page.

// One such stretch, in scroll pixels: from the last position in which one view can be read to the first in which the next one can. Whoever
// has only just left either end is still reading there and is left alone: within `leave` of the beginning on the way on, and within `back` of
// the end on the way back.
export type Passage = { from: number; to: number; leave: number; back: number };

// Where the page should come to rest for someone who stopped at `here` after moving `way` (1 is down, -1 is up); null to leave it where it
// is. It never answers with a place that lies behind them, because a page that pulls back feels broken.
export function restFor(passages: Passage[], here: number, way: number): number | null {
  const passage = passages.find(({ from, to }) => here > from + 1 && here < to - 1);
  if (!passage) return null;
  if (way > 0 && here - passage.from > passage.leave) return passage.to;
  if (way < 0 && passage.to - here > passage.back) return passage.from;
  return null;
}

// How long the page takes to get there, in seconds. A long way takes longer, but never so long that one waits for it.
export function glideTime(distance: number): number {
  return Math.min(1.7, Math.max(0.55, 0.35 + Math.abs(distance) / 950));
}
