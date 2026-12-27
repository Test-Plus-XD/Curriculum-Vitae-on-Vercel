'use client';

import { useRef, type ReactNode } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { onPageSettled } from '@/lib/reveal';
import { FULL_LEAP, leapUnder, sine } from '@/lib/seesaw';
import DadaTypography from './fx/DadaTypography';
import { ARRIVE_EVENT, THROW_EVENT } from './readymade/show';

// Where the wedge stands: the share of the beam on the title's side, and on the object's.
const LONG_ARM = 0.7;
const SHORT_ARM = 0.3;

interface Props {
  title: string;
  // The museum piece at the other end of the beam.
  children: ReactNode;
}

// The opening picture of Projects and Education, after Lissitzky's red beams: a seesaw. The title is so heavy that it has slammed its end to
// the ground and thrown the museum piece at the other end into the air, so the word outweighs the object. The style sheet draws the finished
// picture without any script. With motion the word lies there alone until the piece has come. That falls out of the sky onto its end of the beam
// and flings the word up, or only lifts it where something is written close above; then the word wins, and throws the piece into the air, which is
// told of it and puts itself together there. The movement goes through custom properties that the style sheet adds to the tilt, because GSAP would
// take the elements' own `rotate` over into its transforms and the finished picture would be lost.
export default function Seesaw({ title, children }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const shownRef = useRef(false);

  useGSAP(
    () => {
      const root = rootRef.current;
      const word = root?.querySelector<HTMLElement>('.seesaw-word');
      const piece = root?.querySelector<HTMLElement>('.readymade-piece');
      if (!root || !word || !piece) return;

      gsap.matchMedia().add(FULL_MOTION, (_context, contextSafe) => {
        // The piece comes only once. Whoever has motion switched off and on again finds it in its place.
        if (shownRef.current) return;
        gsap.set(piece, { '--flight': '-200vh' });

        const play = () => {
          const place = (piece.parentElement ?? piece).getBoundingClientRect();
          const watched = place.bottom > 0 && place.top < window.innerHeight;
          const fling = () => void window.setTimeout(() => piece.dispatchEvent(new CustomEvent(THROW_EVENT, { detail: watched })), 0);
          // Nobody is looking any more: whoever scrolls back up finds everything in its place.
          if (!watched) {
            gsap.set(piece, { '--flight': '0px' });
            fling();
            return;
          }
          const tilt = parseFloat(getComputedStyle(root).getPropertyValue('--tilt'));
          const lean = parseFloat(getComputedStyle(piece).rotate) || 0;
          // The box round a word that leans to the left goes down to its lower corner there, and its upper one is a height of the word above that.
          const lying = word.getBoundingClientRect();
          const height = word.offsetHeight * Math.cos((tilt * Math.PI) / 180);
          const writings = [root.previousElementSibling, root.querySelector('figcaption')].filter((writing) => !!writing).map((writing) => writing.getBoundingClientRect());
          const wedge = root.getBoundingClientRect().left + root.clientWidth * LONG_ARM;
          const { dip, hop } = leapUnder(writings, { left: lying.left, top: lying.bottom - height, height }, wedge, tilt);
          // The piece hangs just above its end of the beam, and goes down with it.
          const contact = 8;
          const at = (slope: number) => ({ sway: `${tilt + slope}deg`, flight: `${contact + root.clientWidth * SHORT_ARM * (sine(tilt) + sine(slope))}px` });
          const struck = at(dip);
          const show = gsap
            .timeline()
            .fromTo(piece, { '--flight': `${-place.bottom - place.height * 0.3}px` }, { '--flight': `${contact}px`, duration: 0.42, ease: 'power1.in' }, 0)
            .fromTo(piece, { '--twist': '-40deg' }, { '--twist': `${-lean}deg`, duration: 0.42, ease: 'power1.out' }, 0)
            .to(piece, { '--flight': struck.flight, duration: 0.14, ease: 'power2.out' }, 0.42)
            .fromTo(root, { '--sway': '0deg' }, { '--sway': struck.sway, duration: 0.14, ease: 'power2.out', immediateRender: false }, 0.42);
          if (hop > FULL_LEAP.hop / 3) {
            show.to(word, { y: -hop, duration: 0.3, ease: 'power2.out' }, 0.42).to(word, { y: 0, duration: 0.2, ease: 'power3.in' }, 0.74);
          } else {
            // The word stays on the beam, and its weight begins to tell at once.
            const giving = at(dip - Math.min(1.4, tilt + dip));
            show.to(root, { '--sway': giving.sway, duration: 0.34, ease: 'sine.inOut' }, 0.56).to(piece, { '--flight': giving.flight, duration: 0.34, ease: 'sine.inOut' }, 0.56);
          }
          show
            .to(root, { '--sway': '0deg', duration: 0.8, ease: 'back.out(2.6)' }, 0.9)
            .to(piece, { '--flight': '-56px', '--twist': '8deg', duration: 0.42, ease: 'power3.out' }, 0.92)
            .to(piece, { '--flight': '0px', '--twist': '0deg', duration: 0.6, ease: 'sine.inOut' }, 1.34)
            .call(fling, undefined, 0.92);
        };

        let offSettled = () => {};
        const onArrive = () => {
          shownRef.current = true;
          offSettled = onPageSettled(contextSafe ? (contextSafe(play) as () => void) : play);
        };
        root.addEventListener(ARRIVE_EVENT, onArrive, { once: true });
        return () => {
          root.removeEventListener(ARRIVE_EVENT, onArrive);
          offSettled();
        };
      });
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
