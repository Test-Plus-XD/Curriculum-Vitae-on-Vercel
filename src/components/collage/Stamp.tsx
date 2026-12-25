'use client';

import { useRef, type CSSProperties } from 'react';
import { gsap, useGSAP, FULL_MOTION, ScrollTrigger } from '@/lib/gsap';
import { markReady, playOnReveal } from '@/lib/reveal';
import { ringLetters } from '@/lib/ring';

interface Props {
  // The inscription round the ring.
  ring: string;
  // The large mark in the middle: a figure or a word.
  centre: string;
  // A small line under it.
  sub?: string;
  rotate?: number;
  size?: number;
  className?: string;
  // Slam onto the page when scrolled into view.
  slam?: boolean;
}

// The ring's lettering sits on a circle of radius 65 and is 17 units high, on a stamp 200 units across.
const RING_EMS = (2 * Math.PI * 65) / 17;

// A round rubber stamp, roughened with the shared `fx-ink` filter. It is a mark and not a message, so every letter is painted
// from an attribute and none of it is text in the page.
export default function Stamp({ ring, centre, sub, rotate = -12, size = 132, className = '', slam = true }: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const stamp = ref.current;
      if (!stamp || !slam) return;
      const mm = gsap.matchMedia();
      mm.add(FULL_MOTION, (_context, contextSafe) => {
        gsap.set(stamp, { opacity: 0, scale: 2.4, rotation: rotate - 24 });
        markReady(stamp);
        return playOnReveal(contextSafe, () => {
          ScrollTrigger.create({
            trigger: stamp,
            start: 'top 92%',
            once: true,
            onEnter: () => {
              gsap
                .timeline()
                .to(stamp, { opacity: 0.92, scale: 1, rotation: rotate, duration: 0.32, ease: 'power4.in' })
                .to(stamp, { x: '+=2', y: '+=1', duration: 0.04, yoyo: true, repeat: 3, ease: 'none' });
            },
          });
        });
      });
      markReady(stamp);
    },
    { scope: ref },
  );

  return (
    <span
      ref={ref}
      className={`stamp ${className}`}
      style={{ '--size': `${size}px`, transform: `rotate(${rotate}deg)` } as CSSProperties}
      aria-hidden="true"
      data-fx-hide={slam ? '' : undefined}
    >
      <span className="stamp-print">
        <svg viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="93" strokeWidth="7" />
          <circle cx="100" cy="100" r="80" strokeWidth="2.5" />
          <circle cx="100" cy="100" r="50" strokeWidth="2" />
        </svg>
        {ringLetters(ring, RING_EMS).map(({ char, angle }) => (
          <span key={angle} className="stamp-letter" data-glyphs={char} style={{ rotate: `${angle}deg` }} />
        ))}
        <span className={`stamp-centre ${sub ? 'has-sub' : ''}`} data-glyphs={centre} />
        {sub && <span className="stamp-sub" data-glyphs={sub} />}
      </span>
    </span>
  );
}
