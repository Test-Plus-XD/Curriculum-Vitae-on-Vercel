// How long the pen trembles after the blow, in seconds.
export const RECOIL = 0.6;

// How far the pen has sprung back after a share of that time, as a multiple of the ball's radius: it overshoots, trembles and comes to rest at the
// ball's edge. The flat wedge and the steel nib on it both ask here, so that they stay together.
export const recoil = (share: number) => 1.06 * (1 - Math.exp(-share * 7) * Math.cos(share * 21));
