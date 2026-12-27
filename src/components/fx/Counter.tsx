'use client';

import { useRef } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { playOnReveal } from '@/lib/reveal';

interface Props {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
  // Group thousands with commas (21,031).
  grouped?: boolean;
}

// Writes a number with fixed decimals and, if asked, commas between the thousands.
function format(value: number, decimals: number, grouped: boolean) {
  const fixed = value.toFixed(decimals);
  if (!grouped) return fixed;
  const [whole, fraction] = fixed.split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? `.${fraction}` : '');
}

// Counts up from zero once it is scrolled into view. The page always holds the true figure: the running one is painted over it
// from an attribute, so nobody who reads the text, a person or a machine, ever finds a nought there. The true figure also keeps
// its place, so nothing beside it moves while the digits run.
export default function Counter({ value, decimals = 0, suffix = '', className = '', grouped = true }: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      const run = root?.querySelector<HTMLElement>('[data-run]');
      if (!root || !run) return;
      const show = (figure: number) => {
        run.dataset.glyphs = format(figure, decimals, grouped) + suffix;
      };
      const settle = () => {
        root.classList.remove('is-counting');
        delete run.dataset.glyphs;
      };
      const mm = gsap.matchMedia();

      mm.add(FULL_MOTION, (_context, contextSafe) => {
        const state = { figure: 0 };
        root.classList.add('is-counting');
        show(0);
        const off = playOnReveal(contextSafe, () => {
          gsap.to(state, {
            figure: value,
            duration: 1.6,
            ease: 'expo.out',
            scrollTrigger: { trigger: root, start: 'top 95%', once: true },
            onUpdate: () => show(state.figure),
            onComplete: settle,
          });
        });
        return () => {
          off();
          settle();
        };
      });
    },
    { scope: ref, dependencies: [value, decimals, suffix], revertOnUpdate: true },
  );

  return (
    <span ref={ref} className={`counter ${className}`}>
      <span className="counter-true">{format(value, decimals, grouped) + suffix}</span>
      <span className="counter-run no-print" data-run="" aria-hidden="true" />
    </span>
  );
}
