'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { gsap, useGSAP, FULL_MOTION, prefersReducedMotion } from '@/lib/gsap';
import { markReady, playOnReveal } from '@/lib/reveal';

// The name's letters: each in a type of its own, except the A, which is a ladder, and the I, which is a hand. The words "the I is a
// hand" are the whole joke: it points up, and a click on it goes there.
const LETTERS = [
  { glyph: 'B', face: 'title' },
  { print: 'ladder', width: 613, height: 900 },
  { glyph: 'L', face: 'display' },
  { glyph: 'D', face: 'italic' },
  { glyph: 'W', face: 'title' },
  { print: 'point-up', width: 451, height: 900 },
  { glyph: 'N', face: 'display' },
] as const;

// The closing line of every page, from edge to edge of the window: BALDWIN, set in letters and things. The name stands in the footer
// as text already, so the letters are painted; the hand is a real button.
export default function FooterName() {
  const t = useTranslations('footer');
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();
      mm.add(FULL_MOTION, (_ctx, contextSafe) => {
        gsap.set(q('[data-sort]'), { yPercent: 118 });
        gsap.set(q('.closing-ladder'), { yPercent: 0, rotation: -74, opacity: 0, transformOrigin: '6% 100%' });
        gsap.set(q('.closing-hand'), { yPercent: 104 });
        markReady(root);
        return playOnReveal(contextSafe, () => {
          gsap
            .timeline({ scrollTrigger: { trigger: root, start: 'top 90%', once: true } })
            .to(q('[data-sort]'), { yPercent: 0, duration: 0.85, ease: 'expo.out', stagger: 0.07 }, 0)
            // The ladder is swung up against the L, and the hand goes up last.
            .to(q('.closing-ladder'), { rotation: 0, opacity: 1, duration: 0.95, ease: 'bounce.out' }, 0.22)
            .to(q('.closing-hand'), { yPercent: 0, duration: 0.8, ease: 'back.out(1.9)' }, 0.72);
        });
      });
      markReady(root);
    },
    { scope: rootRef },
  );

  const toTop = () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });

  return (
    <div ref={rootRef} className="closing-name" data-fx-hide="">
      {LETTERS.map((letter) => {
        if ('glyph' in letter) {
          return (
            <span key={letter.glyph} className="closing-sort" aria-hidden="true">
              <span data-sort="" className={`closing-letter closing-${letter.face}`} data-glyphs={letter.glyph} />
            </span>
          );
        }
        const picture = (
          // eslint-disable-next-line @next/next/no-img-element -- a prepared halftone print, never resampled
          <img src={`/images/press/${letter.print}.webp`} width={letter.width} height={letter.height} alt="" loading="lazy" decoding="async" draggable={false} />
        );
        return letter.print === 'ladder' ? (
          <span key="A" className="closing-ladder" aria-hidden="true">
            {picture}
          </span>
        ) : (
          <button key="I" type="button" className="closing-reach" aria-label={t('top')} title={t('top')} onClick={toTop}>
            <span className="closing-hand">{picture}</span>
          </button>
        );
      })}
    </div>
  );
}
