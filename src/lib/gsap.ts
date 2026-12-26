'use client';

import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { CustomEase } from 'gsap/CustomEase';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

// The one place plugins are registered; every client component imports gsap from here.
gsap.registerPlugin(useGSAP, ScrollTrigger, Flip, DrawSVGPlugin, CustomEase, MotionPathPlugin, Draggable, InertiaPlugin);

// "soviet": a hard, mechanical snap — fast out, firm landing.
CustomEase.create('soviet', 'M0,0 C0.08,0.72 0.18,0.98 0.42,1 0.66,1.01 0.8,1 1,1');
// "rewind": slow start, sharp middle, long settle — used by page transitions.
CustomEase.create('rewind', 'M0,0 C0.6,0 0.25,1 1,1');
// "whip": a camera whip-pan — almost no start, a violent middle, a long smear into place (the opening).
CustomEase.create('whip', 'M0,0 C0.5,0 0.18,0.98 0.4,0.995 0.6,1.004 0.8,1 1,1');

gsap.defaults({ ease: 'soviet', duration: 0.8 });

// Entrance animations reveal real content, so they must finish on time even on a starved device or a
// throttled tab. Lag smoothing would count each very slow frame as ~33 ms and stretch them out for seconds.
gsap.ticker.lagSmoothing(0);

// Set before the first paint by the gate in <head> for automated browsers, crawlers and assistants: they get the finished page.
// An entrance that waits for the scroll must not hide anything from them, because a machine does not scroll.
export const STILL_EDITION = typeof document !== 'undefined' && document.documentElement.hasAttribute('data-still');

// The two motion queries every effect branches on. For a machine the first always matches and the second never does; both stay
// single media features, so they can still be joined to others with "and" or turned round with "not all and".
export const REDUCED_MOTION = STILL_EDITION ? '(min-width: 0px)' : '(prefers-reduced-motion: reduce)';
export const FULL_MOTION = STILL_EDITION ? '(max-width: 0px)' : '(prefers-reduced-motion: no-preference)';
export const FINE_POINTER = '(pointer: fine)';

// Whether this visit should see things in their final state instead of moving into it.
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(REDUCED_MOTION).matches;
}

// Takes a draggable off its element for good. GSAP also records how fast every dragged element moves, and `kill` leaves that record
// in place, where it would keep the whole page that the element stood in from being cleared away.
export function removeDraggable(draggable: Draggable) {
  draggable.kill();
  InertiaPlugin.getByTarget(draggable.target)?.kill();
}

export { gsap, useGSAP, ScrollTrigger, Flip, DrawSVGPlugin, MotionPathPlugin, Draggable, InertiaPlugin };
