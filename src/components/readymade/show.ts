/// A 3D piece and what it stands on are two components with animations of their own, so they only speak to each other in events, each sent from a
/// fresh task. This file holds their names apart from the 3D code, which nobody has to load to listen.

// Sent up from a figure's box as soon as there is something to be seen in its place: the living piece, or the print that stands in for it.
export const ARRIVE_EVENT = 'piece:arrive';

// Sent to a piece by the seesaw under it in the moment in which it is thrown into the air. The detail says whether anybody is watching.
export const THROW_EVENT = 'piece:throw';
