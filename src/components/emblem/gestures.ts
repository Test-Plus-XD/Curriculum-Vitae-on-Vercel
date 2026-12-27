import { gsap } from '@/lib/gsap';
import { emblemOf, type EmblemCut } from '@/lib/emblems';
import { snip } from '../collage/snip';

/// What each object does once it has been thrown onto the page, and again whenever a mouse touches it: the one thing it is for. Every
/// movement ends where it began, and none goes far to the left, because the text that runs round the object cannot give way.
const GESTURES: Record<EmblemCut, (object: HTMLElement) => gsap.core.Animation> = {
  // It is tipped, to pour.
  spoon: (object) => gsap.to(object, { transformOrigin: '88% 6%', keyframes: { rotation: [0, -11, -11, 3, 0], easeEach: 'sine.inOut' }, duration: 1.9 }),
  // It draws back, and pulls away over the joints of the rails.
  locomotive: (object) => gsap.to(object, { keyframes: { xPercent: [0, 7, 8, -3, -2, 0], rotation: [0, 0.6, -0.9, 0.7, -0.5, 0], easeEach: 'sine.inOut' }, duration: 1.7 }),
  // It rolls to and fro on its wheels.
  toy: (object) => gsap.to(object, { transformOrigin: '50% 100%', keyframes: { xPercent: [0, 12, -3, 4, 0], rotation: [0, 1.6, -1.8, 0.8, 0], easeEach: 'sine.inOut' }, duration: 2 }),
  // It rocks on its foot and settles.
  cup: (object) => gsap.to(object, { transformOrigin: '44% 100%', keyframes: { rotation: [0, -8, 6, -4, 2, 0], easeEach: 'sine.inOut' }, duration: 1.8 }),
  // It moves as a knight does, two squares up and one across, and takes the move back.
  knight: (object) =>
    gsap
      .timeline({ defaults: { duration: 0.26, ease: 'power3.inOut' } })
      .to(object, { yPercent: -20 })
      .to(object, { xPercent: 10 }, '+=0.06')
      .to(object, { xPercent: 0, yPercent: 0, duration: 0.5 }, '+=0.45'),
  // It blinks twice.
  eye: (object) => gsap.to(object, { transformOrigin: '50% 50%', keyframes: { scaleY: [1, 0.04, 1, 1, 0.04, 1], easeEach: 'power2.inOut' }, duration: 0.95 }),
  // It swims on the spot, tail last.
  fish: (object) => gsap.to(object, { transformOrigin: '22% 50%', keyframes: { rotation: [0, 4, -4, 3, -2, 0], xPercent: [0, 2, -3, 1, -1, 0], easeEach: 'sine.inOut' }, duration: 1.7 }),
  // It pricks up.
  ear: (object) => gsap.to(object, { transformOrigin: '90% 70%', keyframes: { scale: [1, 1.05, 1.01, 1.04, 1], rotation: [0, 3, 0, 2, 0], easeEach: 'sine.inOut' }, duration: 1.4 }),
  // It pecks twice, standing on its feet.
  pigeon: (object) => gsap.to(object, { transformOrigin: '38% 92%', keyframes: { rotation: [0, -9, -1, -10, 0], easeEach: 'power2.inOut' }, duration: 1 }),
  // The blades snip, and the last cut leaves them as they lay.
  'blade-lower': (object) => {
    const [lower, upper] = Array.from(object.children);
    return gsap.timeline().add(snip({ upper, lower }, 3)).to([upper, lower], { rotation: 0, duration: 0.3, ease: 'power2.out' });
  },
  // Four letters and the return of the carriage.
  typewriter: (object) => gsap.to(object, { keyframes: { xPercent: [0, -1.4, -2.8, -4.2, -5.6, -5.6, 0], yPercent: [0, 0.6, 0, 0.6, 0, 0, 0], easeEach: 'power4.out' }, duration: 1.3 }),
  // They are pushed back up the nose.
  spectacles: (object) => gsap.to(object, { transformOrigin: '100% 30%', keyframes: { yPercent: [0, 6, -4, 0], rotation: [0, 1.5, -1, 0], easeEach: 'sine.inOut' }, duration: 1.3 }),
  // It waddles, on feet that stay put.
  penguin: (object) => gsap.to(object, { transformOrigin: '70% 96%', keyframes: { rotation: [0, 4, -2, 4, -2, 0], easeEach: 'sine.inOut' }, duration: 1.8 }),
  // It rings twice.
  clock: (object) =>
    gsap
      .timeline({ repeat: 1, repeatDelay: 0.35 })
      .to(object, { transformOrigin: '50% 100%', keyframes: { rotation: [0, 2, -2, 2, -2, 2, -2, 2, -2, 0], easeEach: 'none' }, duration: 0.5 }),
  // It weighs one side, then the other.
  bust: (object) => gsap.to(object, { transformOrigin: '50% 100%', keyframes: { rotation: [0, -6, 6, -3, 2, 0], easeEach: 'sine.inOut' }, duration: 2.6 }),
};

// Lets the emblem of a project do the one thing it is for.
export const perform = (id: string, object: HTMLElement) => GESTURES[emblemOf(id).parts[0] as EmblemCut](object);
