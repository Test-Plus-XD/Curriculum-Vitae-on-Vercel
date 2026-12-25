'use client';

import { useRef, type ElementType } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { markReady, playOnReveal } from '@/lib/reveal';

interface Props {
  text: string;
  as?: ElementType;
  className?: string;
  id?: string;
}

// A section heading, set like a newspaper's: a heavy bar with the title in wood type below it. Once, on scroll, the bar is drawn across
// and the title rises from behind it. The title is never split into pieces, so assistive technology and translation tools read it as
// it is.
export default function RevealHeading({ text, as: Tag = 'h2', className = '', id }: Props) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const bar = root.querySelector('[data-bar]');
      const heading = root.querySelector('[data-heading]');
      const mm = gsap.matchMedia();

      mm.add(FULL_MOTION, (_ctx, contextSafe) => {
        gsap.set(bar, { scaleX: 0, transformOrigin: '0% 50%' });
        gsap.set(heading, { clipPath: 'inset(-20% -4% 120% -4%)', yPercent: 34 });
        markReady(root);
        return playOnReveal(contextSafe, () => {
          const timeline = gsap.timeline({ scrollTrigger: { trigger: root, start: 'top 88%', once: true } });
          timeline.to(bar, { scaleX: 1, duration: 0.7, ease: 'expo.inOut' }, 0);
          timeline.to(heading, { clipPath: 'inset(-20% -4% -30% -4%)', yPercent: 0, duration: 0.8, ease: 'expo.out', clearProps: 'clipPath' }, 0.32);
        });
      });
      markReady(root);
    },
    { scope: ref },
  );

  return (
    <header ref={ref} className={`section-head ${className}`} data-fx-hide="">
      <span data-bar="" className="section-bar" aria-hidden="true" />
      <Tag id={id} data-heading="" className="font-title section-title">
        {text}
      </Tag>
    </header>
  );
}
