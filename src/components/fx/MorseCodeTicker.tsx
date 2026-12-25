'use client';

import { useMemo, useRef } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';

const MORSE: Record<string, string> = {
  A: '·−', B: '−···', C: '−·−·', D: '−··', E: '·', F: '··−·', G: '−−·', H: '····', I: '··', J: '·−−−',
  K: '−·−', L: '·−··', M: '−−', N: '−·', O: '−−−', P: '·−−·', Q: '−−·−', R: '·−·', S: '···', T: '−',
  U: '··−', V: '···−', W: '·−−', X: '−··−', Y: '−·−−', Z: '−−··',
};

// Spells a line in Morse code, with a gap between letters and a stroke between words.
const toMorse = (line: string) =>
  line
    .toUpperCase()
    .split(' ')
    .map((word) => Array.from(word).map((letter) => MORSE[letter] ?? '').join(' '))
    .join('   /   ');

// A strip of telegraph tape: call signs and their Morse code, running for ever. Decorative, so it is painted and not written.
export default function MorseCodeTicker({ messages, reverse = false }: { messages: string[]; reverse?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const line = useMemo(() => messages.map((message) => `${message}  ·  ${toMorse(message)}   ★   `).join(''), [messages]);

  useGSAP(
    () => {
      const track = ref.current?.querySelector<HTMLElement>('[data-track]');
      if (!track) return;
      const mm = gsap.matchMedia();
      mm.add(FULL_MOTION, () => {
        gsap.fromTo(
          track,
          { xPercent: reverse ? -50 : 0 },
          { xPercent: reverse ? 0 : -50, duration: 90, ease: 'none', repeat: -1 },
        );
      });
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className="morse-ticker no-print" aria-hidden="true">
      <div data-track="" className="morse-track">
        <span data-glyphs={line} />
        <span data-glyphs={line} />
      </div>
    </div>
  );
}
