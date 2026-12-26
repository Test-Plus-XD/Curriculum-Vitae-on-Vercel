'use client';

import { useRef, useState } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { CUTS } from '@/lib/cuts';
import { emblemOf } from '@/lib/emblems';
import { markReady, playOnReveal } from '@/lib/reveal';
import Emblem from './emblem/Emblem';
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

// How long the pointer must stay on a line before its object is fetched, so that lines which are only crossed on the way are not.
const PAUSE = 70;

// The contents of the edition: every project in one list, with a link of its own, because the newspaper above shows only a page at
// a time. On a wide window a stage stands beside the list, and whichever line the visitor is on throws its emblem onto it. The stage is
// decoration: the list is an ordinary one, and works the same without it.
export default function EditionIndex({ heading, stories }: { heading: string; stories: IndexedStory[] }) {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(stories[0].id);
  const wanted = useRef(shown);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const list = root.querySelector<HTMLElement>('.index-list')!;
      const rows = root.querySelectorAll('.index-row');
      const mm = gsap.matchMedia();

      mm.add(FULL_MOTION, (_ctx, contextSafe) => {
        gsap.set(rows, { opacity: 0, x: -34 });
        markReady(list);
        return playOnReveal(contextSafe, () => {
          gsap.to(rows, { opacity: 1, x: 0, duration: 0.55, ease: 'expo.out', stagger: 0.035, clearProps: 'transform', scrollTrigger: { trigger: list, start: 'top 84%', once: true } });
        });
      });
      markReady(list);
    },
    { scope: rootRef },
  );

  // Puts the object of a line on the stage once its picture has arrived, unless the visitor has moved on in the meantime. Where there
  // is no stage, nothing is fetched.
  const point = (id: string) => {
    if (!stageRef.current?.offsetWidth) return;
    wanted.current = id;
    window.setTimeout(async () => {
      if (wanted.current !== id) return;
      await Promise.allSettled(
        emblemOf(id).parts.map((part) => {
          const picture = new Image();
          picture.src = `/images/${CUTS[part].file}`;
          return picture.decode();
        }),
      );
      if (wanted.current === id) setShown(id);
    }, PAUSE);
  };

  return (
    <section ref={rootRef} className="edition-index" aria-labelledby="index-heading">
      <RevealHeading id="index-heading" text={heading} />
      <div className="index-body">
        <ol className="index-list" data-fx-hide="">
          {stories.map((story) => (
            <li key={story.id} className="index-row" onPointerEnter={() => point(story.id)} onFocus={() => point(story.id)}>
              <TransitionLink href={`/projects/${story.id}`} label={story.title}>
                <span className="index-title font-title">
                  <KeepCompounds text={story.title} />
                </span>{' '}
                <span className="index-line">
                  <span className="index-tagline">{story.tagline}</span> <span className="index-page">{story.page}</span>
                </span>
              </TransitionLink>
            </li>
          ))}
        </ol>
        <div ref={stageRef} className="index-stage">
          <Emblem key={shown} id={shown} />
        </div>
      </div>
    </section>
  );
}
