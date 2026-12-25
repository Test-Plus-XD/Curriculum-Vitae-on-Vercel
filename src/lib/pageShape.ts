import type { Outline } from './shapes';

/// Where the page's shape and the page cover meet. They are the same red ink: on navigation the cover grows out of the
/// shape on screen until it fills the window, and once the route has changed the new page's shape shrinks out of it. The two
/// live in different parts of the tree, so this small shared record is all they know about each other.
export const pageShape: {
  // The outline last printed behind the page, in window coordinates.
  drawn: Outline | null;
  // Set when the cover lifts: the next page's shape should start from a window full of red.
  flooded: boolean;
} = { drawn: null, flooded: false };
