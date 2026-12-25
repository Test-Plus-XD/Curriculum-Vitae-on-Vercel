import type { Outline } from './shapes';

/// Where the page's shape and the page cover meet. On navigation the cover opens in the form of the shape on screen, starting from
/// where it stands. The two live in different parts of the tree, so this small shared record is all they know about each other.
export const pageShape: {
  // The outline last printed behind the page, in window coordinates.
  drawn: Outline | null;
} = { drawn: null };
