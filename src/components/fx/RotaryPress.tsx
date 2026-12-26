'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from '@/i18n/navigation';
import { gsap, FULL_MOTION } from '@/lib/gsap';
import { angleOf, nextSpeed, pressFor, type Room } from '@/lib/press';
import { isCovered, onPageSettled } from '@/lib/reveal';

// Measures the window and the blank strip beside the text, which is the same on every page.
function measure(root: HTMLElement): Room {
  const column = document.querySelector('main .page');
  const margin = column ? column.getBoundingClientRect().left + parseFloat(getComputedStyle(column).paddingLeft) : 0;
  return { width: root.clientWidth, height: root.clientHeight, margin: Math.round(margin) };
}

// A printing press, drawn as pale as a watermark in the empty margins: the page is the paper that runs through it, so its wheels turn while
// one scrolls and stand still while one reads. In a narrow window it lies behind the words, paler yet, and never moves, which costs a
// telephone nothing; under reduced motion it never moves either. The CV goes without it, because the poster fills the window there and
// the wall of old papers follows. It is drawn once the page has settled, by the browser only.
export default function RotaryPress() {
  const rootRef = useRef<HTMLDivElement>(null);
  // How far the paper has run, which outlives a change of the window's size.
  const travelRef = useRef(0);
  const [room, setRoom] = useState<Room | null>(null);
  const press = useMemo(() => room && pressFor(room), [room]);
  const needed = usePathname() !== '/';

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const resized = new ResizeObserver(() => setRoom(measure(root)));
    const cancel = onPageSettled(() => resized.observe(root));
    return () => {
      cancel();
      resized.disconnect();
    };
  }, [needed]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !press) return;
    const parts = Array.from(root.querySelectorAll<SVGElement>('.press-wheel'));
    const turn = () => parts.forEach((part, index) => (part.style.transform = `rotate(${angleOf(press.wheels[index], travelRef.current).toFixed(4)}rad)`));
    turn();
    root.dataset.ready = '';
    if (!press.beside) return;

    const media = gsap.matchMedia();
    media.add(FULL_MOTION, () => {
      let scroll = window.scrollY;
      let speed = 0;
      const tick = (_time: number, elapsed: number) => {
        const moved = window.scrollY - scroll;
        if (moved === 0 && speed === 0) return;
        scroll += moved;
        const seconds = Math.min(Math.max(elapsed, 1), 100) / 1000;
        // Under the cover of a page change the scroll only jumps back to the top, and nobody sees the wheels.
        speed = isCovered() ? 0 : nextSpeed(speed, moved, seconds, press.topStep);
        travelRef.current += speed * seconds;
        turn();
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    });
    return () => media.revert();
  }, [press, needed]);

  if (!needed) return null;
  return (
    <div ref={rootRef} className="press" data-beside={press?.beside ? '' : undefined}>
      {press && room && (
        <>
          {press.wheels.map(({ x, y, reach, body, lines }, index) => (
            <svg key={index} className="press-wheel" viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`} style={{ left: x - reach, top: y - reach, width: reach * 2, height: reach * 2 }}>
              <path className="press-body" d={body} />
              <path className="press-lines" d={lines} />
            </svg>
          ))}
          <svg className="press-still" viewBox={`0 0 ${room.width} ${room.height}`}>
            <path className="press-shade" d={press.shade} />
            <path className="press-axes" d={press.axes} />
            {press.paper && <path className="press-paper" d={press.paper} />}
          </svg>
        </>
      )}
    </div>
  );
}
