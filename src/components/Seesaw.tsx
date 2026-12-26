'use client';

import { useRef, type ReactNode } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { playOnReveal } from '@/lib/reveal';
import DadaTypography from './fx/DadaTypography';

// How far the beam dips towards the object before the title wins, in degrees past the level.
const DIP = 2.5;

interface Props {
  title: string;
  // The museum piece at the other end of the beam.
  children: ReactNode;
}

// The opening picture of Projects and Education, after Lissitzky's red beams: a seesaw. The title is so heavy that it has slammed its end to
// the ground and thrown the museum piece at the other end into the air, so the word outweighs the object. The style sheet draws the finished
// picture without any script. With motion it is played out from there: the object comes down on its end and the beam gives way to it, until
// the word drops. The movement goes through custom properties that the style sheet adds to the tilt, because GSAP would take the elements'
// own `rotate` over into its transforms and the finished picture would be lost.
export default function Seesaw({ title, children }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      const word = root?.querySelector<HTMLElement>('.seesaw-word');
      const piece = root?.querySelector<HTMLElement>('.readymade-piece');
      if (!root || !word || !piece) return;

      gsap.matchMedia().add(FULL_MOTION, (_context, contextSafe) =>
        playOnReveal(contextSafe, () => {
          const tilt = parseFloat(getComputedStyle(root).getPropertyValue('--tilt'));
          const lean = parseFloat(getComputedStyle(piece).rotate) || 0;
          const sine = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
          // The short arm of the beam is three tenths of its length, which tells how far down the object has to come to stand on it.
          const fall = root.clientWidth * 0.3 * (sine(tilt) + sine(DIP)) + 8;
          gsap
            .timeline()
            .fromTo(root, { '--sway': '0deg' }, { '--sway': `${tilt + DIP}deg`, duration: 0.5, ease: 'power2.inOut' }, 0.1)
            .fromTo(piece, { '--flight': '0px', '--twist': '0deg' }, { '--flight': `${fall}px`, '--twist': `${-lean}deg`, duration: 0.5, ease: 'power2.in' }, 0.02)
            .to(word, { y: -30, duration: 0.4, ease: 'power2.out' }, 0.2)
            .to(word, { y: 0, duration: 0.16, ease: 'power3.in' }, 0.6)
            .to(root, { '--sway': '0deg', duration: 0.8, ease: 'back.out(2.6)' }, 0.72)
            .to(piece, { '--flight': '-40px', '--twist': '7deg', duration: 0.4, ease: 'power3.out' }, 0.74)
            .to(piece, { '--flight': '0px', '--twist': '0deg', duration: 0.6, ease: 'sine.inOut' }, 1.14);
        }),
      );
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="seesaw">
      <div className="seesaw-load">
        <div className="seesaw-word">
          <DadaTypography as="h1" text={title} className="hero-title font-title" colorShift intensity={1} />
        </div>
      </div>
      {children}
    </div>
  );
}
