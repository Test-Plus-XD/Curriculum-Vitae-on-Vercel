'use client';

import { useRef, type ElementType } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { markReady, playOnReveal } from '@/lib/reveal';
import type { CutName } from '@/lib/cuts';
import Cut from '../collage/Cut';

interface Props {
  text: string;
  as?: ElementType;
  className?: string;
  // The printer's cut that opens the section: a picture used as if it were a word.
  cut?: CutName;
  id?: string;
}

// A section heading, set like a newspaper's: a heavy bar with the title in wood type below it, and on the bar, as on a shelf, a small
// stock picture. Once, on scroll, the bar is drawn across, the title rises from behind it and the object is dropped onto its shelf.
// The title is never split into pieces, so assistive technology and translation tools read it as it is.
export default function RevealHeading({ text, as: Tag = 'h2', className = '', cut, id }: Props) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const bar = root.querySelector('[data-bar]');
      const picture = root.querySelector('[data-cut]');
      const heading = root.querySelector('[data-heading]');
      const mm = gsap.matchMedia();

      mm.add(FULL_MOTION, (_ctx, contextSafe) => {
        gsap.set(bar, { scaleX: 0, transformOrigin: '0% 50%' });
        gsap.set(heading, { clipPath: 'inset(-20% -4% 120% -4%)', yPercent: 34 });
        if (picture) gsap.set(picture, { y: -170, opacity: 0, rotation: -19 });
        markReady(root);
        return playOnReveal(contextSafe, () => {
          const timeline = gsap.timeline({ scrollTrigger: { trigger: root, start: 'top 88%', once: true } });
          timeline.to(bar, { scaleX: 1, duration: 0.7, ease: 'expo.inOut' }, 0);
          timeline.to(heading, { clipPath: 'inset(-20% -4% -30% -4%)', yPercent: 0, duration: 0.8, ease: 'expo.out', clearProps: 'clipPath' }, 0.32);
          if (picture) {
            // It lands on one corner, and rocks until it stands.
            timeline.to(picture, { opacity: 1, duration: 0.12 }, 0.5);
            timeline.to(picture, { y: 0, duration: 0.72, ease: 'bounce.out' }, 0.5);
            timeline.to(picture, { rotation: 0, duration: 1.5, ease: 'elastic.out(1.25, 0.24)' }, 0.74);
          }
        });
      });
      markReady(root);
    },
    { scope: ref },
  );

  return (
    <header ref={ref} className={`section-head ${cut ? 'has-cut' : ''} ${className}`} data-fx-hide="">
      {cut && (
        <span className="section-cut" data-cut="">
          <Cut name={cut} />
        </span>
      )}
      <span data-bar="" className="section-bar" aria-hidden="true" />
      <Tag id={id} data-heading="" className="font-title section-title">
        {text}
      </Tag>
    </header>
  );
}
