// Fired (and bubbled) by the lead type's canvas each time the type meets the paper, so the page can leave the impression.
// It has a file of its own, so listening for it does not load the 3D code.
export const PRESS_EVENT = 'type:press';
