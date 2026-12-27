'use client';

import { useRef } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { markReady, playOnReveal } from '@/lib/reveal';
import { TOWER, capstone, towerBricks } from '@/lib/tower';

// Nineteen courses as nineteen squares, stacked by semester. The capstone is the page's own shape: the red square that stood
// behind the statue shrinks and settles on the marked place as this section arrives (`data-shape="capstone"`). Where the
// shape does not travel (reduced motion, no JavaScript) the drawing's own capstone shows. Decorative: the figures beside
// it say the same in words.
export default function CourseTower({ courses }: { courses: number[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const bricks = towerBricks(courses);
  const cap = capstone(courses);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add(FULL_MOTION, (_context, contextSafe) => {
        const squares = gsap.utils.toArray<SVGRectElement>('[data-brick]', root);
        gsap.set(squares, { autoAlpha: 0, y: -TOWER.height * 0.9, rotation: () => gsap.utils.random(-50, 50), transformOrigin: '50% 50%' });
        markReady(root);
        // The squares fall one after another; each lands askew and is knocked square by its own weight.
        return playOnReveal(contextSafe, () => {
          gsap
            .timeline({ scrollTrigger: { trigger: root, start: 'top 72%', once: true } })
            .to(squares, { autoAlpha: 1, duration: 0.08, stagger: 0.055 }, 0)
            .to(squares, { y: 0, duration: 0.55, ease: 'power2.in', stagger: 0.055 }, 0)
            .to(squares, { rotation: 0, duration: 0.5, ease: 'back.out(3)', stagger: 0.055 }, 0.4);
        });
      });
      mm.add(`not all and ${FULL_MOTION}`, () => markReady(root));
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="tower" data-fx-hide="" aria-hidden="true">
      <svg viewBox={`0 0 ${TOWER.width} ${TOWER.height}`}>
        {bricks.map((brick, index) => (
          <g key={index} transform={`translate(${brick.x.toFixed(1)} ${brick.y}) rotate(${brick.angle.toFixed(2)})`}>
            <rect data-brick="" className={`brick brick-${brick.semester + 1}`} x={-TOWER.side / 2} y={-TOWER.side / 2} width={TOWER.side} height={TOWER.side} />
          </g>
        ))}
        <rect data-shape-anchor="" className="tower-place" x={cap.x - TOWER.cap / 2} y={cap.y - TOWER.cap / 2} width={TOWER.cap} height={TOWER.cap} />
        <rect
          className="tower-cap"
          x={cap.x - TOWER.cap / 2}
          y={cap.y - TOWER.cap / 2}
          width={TOWER.cap}
          height={TOWER.cap}
          transform={`rotate(${TOWER.capAngle} ${cap.x} ${cap.y})`}
        />
      </svg>
    </div>
  );
}
