'use client';

import { useRef } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { markReady, playOnReveal } from '@/lib/reveal';
import KeepCompounds from './KeepCompounds';
import RevealHeading from './fx/RevealHeading';
import TransitionLink from './transition/TransitionLink';

export interface IndexedStory {
  id: string;
  title: string;
  tagline: string;
  // Where the newspaper prints it, already in words, e.g. "Page 2".
  page: string;
}

// The contents of the edition: every project in one list, with a link of its own, because the newspaper above shows only a page at
// a time. A printer's hand reaches in from the edge of the window and points at whichever line the visitor is on. The hand is
// decoration: the list is an ordinary one, and works the same without it.
export default function EditionIndex({ heading, stories }: { heading: string; stories: IndexedStory[] }) {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const q = gsap.utils.selector(root);
      const list = q('.index-list')[0] as HTMLElement;
      const rows = q('.index-row') as HTMLElement[];
      const hand = q('.index-hand')[0] as HTMLElement;
      const mm = gsap.matchMedia();

      mm.add(FULL_MOTION, (_ctx, contextSafe) => {
        gsap.set(rows, { opacity: 0, x: -34 });
        markReady(list);
        return playOnReveal(contextSafe, () => {
          gsap.to(rows, { opacity: 1, x: 0, duration: 0.55, ease: 'expo.out', stagger: 0.035, clearProps: 'transform', scrollTrigger: { trigger: list, start: 'top 84%', once: true } });
        });
      });
      markReady(list);

      // Only where there is a margin for the arm, and a pointer to follow.
      mm.add(`${FULL_MOTION} and (pointer: fine) and (min-width: 1200px)`, () => {
        const toRow = gsap.quickTo(hand, 'y', { duration: 0.42, ease: 'back.out(1.6)' });
        const centre = (row: HTMLElement) => row.offsetTop + row.offsetHeight / 2;
        gsap.set(hand, { xPercent: -112, y: centre(rows[0]) });
        gsap.to(hand, { xPercent: -26, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: list, start: 'top 70%', once: true } });
        const point = (event: Event) => {
          const row = (event.target as Element).closest<HTMLElement>('.index-row');
          if (!row) return;
          toRow(centre(row));
          gsap.to(hand, { xPercent: 0, duration: 0.3, ease: 'back.out(2.4)', overwrite: 'auto' });
        };
        const rest = () => gsap.to(hand, { xPercent: -26, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
        list.addEventListener('pointerover', point);
        list.addEventListener('focusin', point);
        list.addEventListener('pointerleave', rest);
        return () => {
          list.removeEventListener('pointerover', point);
          list.removeEventListener('focusin', point);
          list.removeEventListener('pointerleave', rest);
        };
      });
    },
    { scope: rootRef },
  );

  return (
    <section ref={rootRef} className="edition-index" aria-labelledby="index-heading">
      <RevealHeading id="index-heading" text={heading} cut="typewriter" />
      <div className="index-body">
        {/* eslint-disable-next-line @next/next/no-img-element -- a prepared halftone print, never resampled */}
        <img className="index-hand" src="/images/press/point-right.webp" width={1200} height={538} alt="" aria-hidden="true" loading="lazy" decoding="async" draggable={false} />
        <ol className="index-list" data-fx-hide="">
          {stories.map((story) => (
            <li key={story.id} className="index-row">
              <TransitionLink href={`/projects/${story.id}`} label={story.title}>
                <span className="index-title font-title">
                  <KeepCompounds text={story.title} />
                </span>{' '}
                <span className="index-tagline">{story.tagline}</span>{' '}
                <span className="index-page">{story.page}</span>
              </TransitionLink>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
