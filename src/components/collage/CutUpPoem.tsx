'use client';

import { useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { gsap, useGSAP, Flip, prefersReducedMotion } from '@/lib/gsap';
import { cutUp, hashSeed, rng, shuffled } from '@/lib/collage';

interface Props {
  text: string;
  title: string;
  hint: string;
  shake: string;
  restore: string;
  credit: string;
  resultLabel: string;
}

// Cut-up poetry after Tristan Tzara: the profile is scissored into slips, "shake the bag" spills them into a new order (with
// Flip) and "restore" sorts them back. The profile already stands on the sheet above, so the slips are painted and add no text of
// their own. Once a visitor has shaken the bag, the new arrangement is announced for screen readers. Screen only.
export default function CutUpPoem({ text, title, hint, shake, restore, credit, resultLabel }: Props) {
  const locale = useLocale();
  const slips = useMemo(() => cutUp(text, locale), [text, locale]);
  const identity = useMemo(() => slips.map((_, i) => i), [slips]);
  const [order, setOrder] = useState<number[]>(identity);
  const [tilts, setTilts] = useState<number[]>(() => slips.map((s, i) => tilt(hashSeed(s) + i)));
  const rootRef = useRef<HTMLElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const joiner = locale === 'zh-hk' ? '' : ' ';
  const shaken = order.some((v, i) => v !== i);
  // What the last toss spelled, for screen readers: nothing until somebody has asked for it.
  const [poem, setPoem] = useState('');

  const { contextSafe } = useGSAP({ scope: rootRef });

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
      flipState.current = Flip.getState(root.querySelectorAll('[data-slip]'));
      // A toss as they fall: the paper inside each slip jumps while Flip moves the slip itself.
      gsap.to(root.querySelectorAll('[data-slip-paper]'), {
        y: () => gsap.utils.random(-30, -10),
        duration: 0.2,
        yoyo: true,
        repeat: 1,
        ease: 'power2.out',
        stagger: { each: 0.01, from: 'random' },
      });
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
    <section ref={rootRef} className="cutup no-print" aria-label={title}>
      <div className="cutup-head">
        <h2 className="cutup-title font-title">{title}</h2>
        <p className="cutup-hint">{hint}</p>
      </div>
      <div className="cutup-slips" aria-hidden="true">
        {order.map((index) => (
          <span
            key={index}
            data-slip=""
            data-flip-id={`slip-${index}`}
            className={`slip ${index % 5 === 0 ? 'slip-red' : index % 7 === 3 ? 'slip-ink' : ''}`}
          >
            <span data-slip-paper="" data-glyphs={slips[index]} style={{ rotate: `${tilts[index] ?? 0}deg` }} />
          </span>
        ))}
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
  return (rng(seed)() * 2 - 1) * 3;
}
