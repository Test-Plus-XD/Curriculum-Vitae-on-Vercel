'use client';

import { useRef } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { markReady, playOnReveal } from '@/lib/reveal';
import Emblem from './Emblem';
import { perform } from './gestures';

// The emblem in a case study: as large as a poster, hanging over the window's edge, with the story set round its outline. It is thrown in
// from that edge when it is first scrolled to, and then makes its gesture. Under reduced motion it simply lies there.
export default function CaseEmblem({ id }: { id: string }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const object = root.querySelector<HTMLElement>('.emblem-object')!;
      const mm = gsap.matchMedia();

      mm.add(FULL_MOTION, (_ctx, contextSafe) => {
        let gesture: gsap.core.Animation | undefined;
        let landed = false;
        const act = contextSafe!(() => {
          if (landed && !gesture?.isActive()) gesture = perform(id, object);
        }) as () => void;
        const touch = (event: PointerEvent) => event.pointerType === 'mouse' && act();
        root.addEventListener('pointerenter', touch);
        gsap.set(object, { x: () => window.innerWidth * 0.62, y: -70, rotation: 24 });
        markReady(root);
        const off = playOnReveal(contextSafe, () => {
          gsap.to(object, {
            x: 0,
            y: 0,
            rotation: 0,
            duration: 0.95,
            ease: 'expo.out',
            scrollTrigger: { trigger: root, start: 'top 72%', once: true },
            onComplete: () => {
              landed = true;
              act();
            },
          });
        });
        return () => {
          off();
          root.removeEventListener('pointerenter', touch);
        };
      });
      markReady(root);
    },
    { scope: rootRef, dependencies: [id] },
  );

  // Its entrance starts beyond the window's edge, where a lazy picture would never be fetched.
  return <Emblem ref={rootRef} id={id} className="case-emblem" eager="low" hidden />;
}
