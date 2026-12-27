// The opening's beats, in seconds on the master timeline (five seconds in all). Kept apart from the timeline so that tests and the 3D set can read
// them without loading GSAP.
export const LABELS = {
  dark: 0,
  // The first second is as flat as a print. Circle, line, triangle and square follow each other from cut to cut,
  alphabet: 0.04,
  // settle into a poster with the name on it,
  poster: 0.62,
  // and the pen sets out from its corner.
  strike: 0.76,
  // Its blow switches the lamp on, and whatever was flat turns solid where it lies.
  build: 1,
  // The sheet tips back like a table top, and the shadows wander round with the lamp. The name stands still to be read.
  turn: 1.14,
  // The name tears loose.
  scatter: 1.84,
  // The camera whips round, and a head behind giant letters holds it for a moment.
  whip: 1.96,
  head: 2.22,
  // It whips on to Kwun Tong, where Sputnik sits in the sun like a stopper. A hand rises and closes round it,
  leave: 2.62,
  hand: 2.84,
  // tears it out of the paper, turns it to be seen,
  pull: 3.24,
  // and lets it go.
  launch: 3.92,
  // The cover lifts while the ribbon is still a thin streak, so the page does its entrance set-up (text splitting, scroll triggers, first paints)
  // before the window widens, and is mid-entrance inside it.
  reveal: 4.02,
  window: 4.42,
  end: 5,
} as const;

export type Labels = typeof LABELS;
