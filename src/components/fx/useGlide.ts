'use client';

import { useCallback, useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '@/lib/gsap';
import { isCovered, isOpening } from '@/lib/reveal';
import { glideTime, restFor, type Passage } from '@/lib/passages';

// How long the scroll has to stand still before the page moves by itself, in seconds.
const PAUSE = 0.16;

// The keys that scroll a page.
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ']);

// How far the page is scrolled when the top of an element stands `gap` pixels below the fixed header.
export function scrollTo(element: Element, gap = 0): number {
  const header = document.querySelector('.site-header')?.clientHeight ?? 0;
  return Math.max(0, Math.round(element.getBoundingClientRect().top + window.scrollY - header - gap));
}

// The last scroll position in which a block can still be read as a whole: its foot at the foot of the window or, if it is lower than the
// window, its head at the header.
export function lastView(element: Element): number {
  return Math.max(scrollTo(element), Math.round(element.getBoundingClientRect().bottom + window.scrollY - window.innerHeight));
}

/// The gentle snapping of the site. A component names the passages of its page in which there is nothing to read, measured afresh every time;
/// whoever stops in one is taken to its end in one smooth movement. Any wheel, touch, key or press takes over at once. It only follows a
/// wheel, a touch or a scrolling key: someone who drags the scroll bar puts the page exactly where they want it, and a restored scroll
/// position or a link to a place on the page is left alone as well. Under reduced motion, and for machines, the page never moves by itself.
/// The function that it returns glides to any place on request.
export default function useGlide(measure: () => Passage[]): (to: number) => void {
  const measureRef = useRef(measure);
  const glideRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    measureRef.current = measure;
  });

  // Moves the page. The position is set directly on every frame; a smooth scroll of the browser's own could be neither timed nor eased.
  const glide = useCallback((to: number) => {
    glideRef.current?.kill();
    if (prefersReducedMotion()) {
      window.scrollTo({ top: to, behavior: 'instant' });
      return;
    }
    const position = { y: window.scrollY };
    glideRef.current = gsap.to(position, {
      y: to,
      duration: glideTime(to - position.y),
      ease: 'sine.inOut',
      onUpdate: () => window.scrollTo({ top: position.y, behavior: 'instant' }),
      onComplete: () => {
        glideRef.current = null;
      },
    });
  }, []);

  useEffect(() => {
    let last = window.scrollY;
    let way = 0;
    let byHand = false;
    let held = false;

    const stop = () => {
      glideRef.current?.kill();
      glideRef.current = null;
    };
    // The scroll has come to a stop: is there anything to read here?
    const settle = () => {
      if (!byHand || held || glideRef.current) return;
      byHand = false;
      const zoomedIn = (window.visualViewport?.scale ?? 1) > 1.01;
      if (zoomedIn || isCovered() || isOpening() || prefersReducedMotion()) return;
      const rest = restFor(measureRef.current(), window.scrollY, way);
      if (rest !== null) glide(rest);
    };
    const pause = gsap.delayedCall(PAUSE, settle).pause();

    const onScroll = () => {
      const here = window.scrollY;
      if (here !== last) way = Math.sign(here - last);
      last = here;
      if (!glideRef.current) pause.restart(true);
    };
    // A touchpad goes on sending tiny turns of the wheel after the page has stopped, so each of them starts the pause again.
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.deltaY === 0) return;
      byHand = true;
      stop();
      pause.restart(true);
    };
    const onTouch = (event: TouchEvent) => {
      held = event.touches.length > 0;
      if (event.type === 'touchmove') byHand = true;
      stop();
      if (!held) pause.restart(true);
    };
    const onKey = (event: KeyboardEvent) => {
      stop();
      if (SCROLL_KEYS.has(event.key)) byHand = true;
    };

    const passive = { passive: true } as const;
    window.addEventListener('scroll', onScroll, passive);
    window.addEventListener('wheel', onWheel, passive);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', stop);
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) window.addEventListener(type, onTouch, passive);
    return () => {
      stop();
      pause.kill();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', stop);
      for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) window.removeEventListener(type, onTouch);
    };
  }, [glide]);

  return glide;
}
