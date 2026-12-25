import { gsap } from '@/lib/gsap';

// Closes and opens a pair of scissors a few times: one snip is about a fifth of a second. The two blades are turned about the rivet,
// which the style sheet sets as their transform origin.
export function snip(blades: { upper: Element; lower: Element }, times: number) {
  return gsap
    .timeline({ repeat: times - 1 })
    .to(blades.upper, { rotation: 8, duration: 0.09, ease: 'power2.in' }, 0)
    .to(blades.lower, { rotation: -7, duration: 0.09, ease: 'power2.in' }, 0)
    .to(blades.upper, { rotation: -9, duration: 0.14, ease: 'power2.out' }, 0.1)
    .to(blades.lower, { rotation: 8, duration: 0.14, ease: 'power2.out' }, 0.1);
}
