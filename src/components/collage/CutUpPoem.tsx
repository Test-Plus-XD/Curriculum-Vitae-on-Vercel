'use client';

import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { useLocale } from 'next-intl';
import { gsap, useGSAP, Flip, FULL_MOTION, ScrollTrigger, prefersReducedMotion } from '@/lib/gsap';
import { cutUp, hashSeed, rng, shuffled } from '@/lib/collage';
import { markReady, playOnReveal } from '@/lib/reveal';
import Cut from './Cut';
import { snip } from './snip';
import { Rip } from './Paper';

interface Props {
  text: string;
  title: string;
  hint: string;
  shake: string;
  restore: string;
  credit: string;
  resultLabel: string;
}

// How one word was printed before it was cut out: on which paper, in which type, how large, and how far it fell out of line.
interface Look {
  paper: string;
  face: string;
  size: number;
  drop: number;
}

// The page each word was cut from. Most are small newsprint in typewriter; now and then a headline falls out.
function look(word: string, index: number): Look {
  const next = rng(hashSeed(`${word}-${index}`));
  const pick = <T,>(options: readonly T[]) => options[Math.floor(next() * options.length)];
  const paper = pick(['', '', '', 'slip-scrap', 'slip-scrap', 'slip-red', 'slip-ink']);
  const face = pick(['', '', '', 'slip-title', 'slip-title', 'slip-italic', 'slip-display']);
  const share = next();
  // Set types keep to their own sizes: a typewriter has only one, and a long word is never blown up.
  const largest = word.length > 9 ? 1.5 : 2.5;
  const size = face === '' ? 1 : Math.min(largest, share > 0.86 ? 2.5 : share > 0.55 ? 1.75 : 1.25);
  return { paper, face, size, drop: Math.round((next() * 2 - 1) * 9) };
}

// Cut-up poetry after Tristan Tzara: scissors go through the profile and its words drop out in slips, "shake the bag" spills them
// into a new order (with Flip) and "restore" sorts them back. The profile already stands on the sheet above, so the slips are
// painted and add no text of their own. Once a visitor has shaken the bag, the new arrangement is announced for screen readers.
// Screen only.
export default function CutUpPoem({ text, title, hint, shake, restore, credit, resultLabel }: Props) {
  const locale = useLocale();
  const slips = useMemo(() => cutUp(text, locale), [text, locale]);
  const looks = useMemo(() => slips.map(look), [slips]);
  const identity = useMemo(() => slips.map((_, i) => i), [slips]);
  const [order, setOrder] = useState<number[]>(identity);
  const [tilts, setTilts] = useState<number[]>(() => slips.map((s, i) => tilt(hashSeed(s) + i)));
  const rootRef = useRef<HTMLElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const fallRef = useRef<gsap.core.Timeline | null>(null);
  const joiner = locale === 'zh-hk' ? '' : ' ';
  const shaken = order.some((v, i) => v !== i);
  // What the last toss spelled, for screen readers: nothing until somebody has asked for it.
  const [poem, setPoem] = useState('');

  const { contextSafe } = useGSAP({ scope: rootRef });
  const blades = () => ({ upper: rootRef.current!.querySelector('.cut-blade-upper')!, lower: rootRef.current!.querySelector('.cut-blade-lower')! });

  // The first time it comes into view the scissors snip their way in from the edge of the sheet, and the words fall out beneath.
  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();
      mm.add(FULL_MOTION, (_ctx, safe) => {
        const words = q('[data-slip]');
        gsap.set(q('.cutup-scissors'), { x: 520, y: 60 });
        gsap.set(words, { opacity: 0 });
        markReady(root);
        // Waiting beyond the edge of the sheet, the blades are clipped and would not load by themselves: fetch them two screens ahead.
        ScrollTrigger.create({
          trigger: root,
          start: 'top 300%',
          once: true,
          onEnter: () => q('.cutup-scissors img').forEach((blade) => blade.setAttribute('loading', 'eager')),
        });
        return playOnReveal(safe, () => {
          fallRef.current = gsap
            .timeline({ scrollTrigger: { trigger: q('.cutup-slips')[0], start: 'top 82%', once: true } })
            .to(q('.cutup-scissors'), { x: 0, y: 0, duration: 1.25, ease: 'power2.out' }, 0)
            .add(snip(blades(), 6), 0.05)
            .fromTo(
              words,
              { opacity: 0, y: () => gsap.utils.random(-260, -120), x: () => gsap.utils.random(20, 160), rotation: () => gsap.utils.random(-70, 70) },
              { opacity: 1, y: 0, x: 0, rotation: 0, duration: 0.62, ease: 'power3.in', stagger: { amount: 1.05, from: 'random' }, clearProps: 'transform' },
              0.25,
            );
        });
      });
      markReady(root);
    },
    { scope: rootRef },
  );

  useGSAP(
    () => {
      const state = flipState.current;
      if (!state) return;
      flipState.current = null;
      Flip.from(state, {
        duration: 0.9,
        ease: 'back.out(1.15)',
        stagger: { each: 0.012, from: 'random' },
        absolute: false,
      });
    },
    { scope: rootRef, dependencies: [order] },
  );

  const rearrange = contextSafe((next: number[], nextTilts: number[]) => {
    const root = rootRef.current;
    if (root && !prefersReducedMotion()) {
      // Words that are still falling land first, so that they are thrown from where they belong.
      fallRef.current?.progress(1);
      flipState.current = Flip.getState(root.querySelectorAll('[data-slip]'));
      snip(blades(), 2);
      // A toss as they fall: the paper inside each slip jumps while Flip moves the slip itself. It always jumps from the ground, even if the bag is
      // shaken again in the middle of it, and through a custom property, because GSAP would take the slip's own tilt over into its transform.
      gsap.fromTo(
        root.querySelectorAll('[data-slip-paper]'),
        { '--toss': '0px' },
        {
          '--toss': () => `${gsap.utils.random(-30, -10)}px`,
          duration: 0.2,
          yoyo: true,
          repeat: 1,
          ease: 'power2.out',
          stagger: { each: 0.01, from: 'random' },
          overwrite: true,
        },
      );
    }
    setOrder(next);
    setTilts(nextTilts);
    setPoem(`${resultLabel}: ${next.map((index) => slips[index]).join(joiner)}`);
  });

  const onShake = () => {
    const seed = Date.now();
    const rand = rng(seed);
    rearrange(
      shuffled(identity, seed),
      slips.map(() => (rand() * 2 - 1) * 7),
    );
  };

  const onRestore = () =>
    rearrange(
      identity,
      slips.map((s, i) => tilt(hashSeed(s) + i)),
    );

  return (
    <section ref={rootRef} className="cutup no-print" aria-label={title} data-fx-hide="">
      <Rip seed="poem" />
      <div className="cutup-scissors" aria-hidden="true">
        <Cut name="blade-lower" />
        <Cut name="blade-upper" />
      </div>
      <div className="cutup-head">
        <h2 className="cutup-title font-title">{title}</h2>
        <p className="cutup-hint">{hint}</p>
      </div>
      <div className="cutup-slips" aria-hidden="true">
        {order.map((index) => {
          const { paper, face, size, drop } = looks[index];
          return (
            <span key={index} data-slip="" data-flip-id={`slip-${index}`} className={`slip ${paper} ${face}`} style={{ '--size': size, '--drop': drop } as CSSProperties}>
              <span data-slip-paper="" data-glyphs={slips[index]} style={{ '--lean': `${tilts[index] ?? 0}deg` } as CSSProperties} />
            </span>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        {poem}
      </p>
      <div className="cutup-actions">
        <button type="button" className="action-button action-primary" onClick={onShake}>
          {shake}
        </button>
        <button type="button" className="action-button" onClick={onRestore} disabled={!shaken}>
          {restore}
        </button>
        <span className="cutup-credit">{credit}</span>
      </div>
    </section>
  );
}

// How crookedly a slip lies, in degrees; the same slip always lies the same way until the bag is shaken.
function tilt(seed: number) {
  return (rng(seed)() * 2 - 1) * 5;
}
