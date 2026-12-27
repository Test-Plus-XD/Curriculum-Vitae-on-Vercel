'use client';

import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { REDUCED_MOTION, prefersReducedMotion } from '@/lib/gsap';
import { afterWatching, onPageSettled, watchView, whenFree } from '@/lib/reveal';
import { sendFor, type PieceName } from './ahead';
import { ARRIVE_EVENT } from './show';

// How far a three-dimensional figure has come: not asked for, on its way, so late that its baked print stands in for it, alive, or a print for
// good because it cannot be drawn here.
export type LiveState = 'waiting' | 'loading' | 'late' | 'ready' | 'failed';

/// A three-dimensional figure is sent for as soon as the page's script runs, and its canvas is mounted in the first moment that disturbs nobody:
/// behind the wall of a page change, if there is one. Until it is alive its place stays empty (the style sheet hides the print), and then it
/// makes an entrance of its own. The title and the text never wait for it.
///
/// The baked print is for whoever cannot have the living piece: under reduced motion, for machines, without JavaScript or WebGL, and when the
/// connection is so slow that the place would stay empty for long. A piece that comes after that takes the print's place in the same pose.

interface Options {
  // For a figure whose action leaves something behind: a touch wakes it under reduced motion too.
  evenStill?: boolean;
  // How long the canvas may wait for a calm page, in milliseconds. A figure that is not seen yet can wait longer.
  patience?: number;
}

// How far away a figure is sent for, as a margin round the window, and the same as a share of its height.
const REACH = 1.5;
const MARGIN = `${REACH * 100}% 0px`;
// How long a visitor may look at an empty place before the print stands in, in milliseconds.
const LATE = 8000;

// Whether a figure is within reach. One that is not laid out at all, as the lead type on a phone, never is.
function isNear(box: HTMLElement) {
  const { top, bottom, width } = box.getBoundingClientRect();
  return width > 0 && top < window.innerHeight * (1 + REACH) && bottom > -window.innerHeight * REACH;
}

// Keeps one such figure. `load` fetches the code of its canvas; it has to be the same function every time. `boxRef` goes to the figure's box.
// `Canvas` is what to mount in it, or null while there is nothing to mount. It does not come through `next/dynamic`, because React holds back
// whatever arrives behind a Suspense boundary for 0.3 s. `printed`, `onReady` and `onFail` go to the canvas; `printed` tells it whether the print
// stands in its place. `touch` is the figure's action, and does nothing until the piece is alive.
export function useLive<Props>(piece: PieceName, load: () => Promise<{ default: ComponentType<Props> }>, { evenStill = false, patience }: Options = {}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const actRef = useRef<(() => void) | null>(null);
  const wakeRef = useRef(() => {});
  const stateRef = useRef<LiveState>('waiting');
  const [state, setState] = useState<LiveState>('waiting');
  const [Canvas, setCanvas] = useState<ComponentType<Props> | null>(null);

  const become = useCallback((next: LiveState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const cleanups: (() => void)[] = [];
    let woken = false;
    let left = false;
    // Without `js-fx` this script has come so late that the print has been standing there for a while (see the gate). If the code cannot be
    // fetched, because the connection has gone or the site has been deployed anew, the print takes the place for good.
    const wake = () => {
      if (woken) return;
      woken = true;
      become(document.documentElement.classList.contains('js-fx') ? 'loading' : 'late');
      sendFor(piece);
      let offClock = () => {};
      cleanups.push(
        onPageSettled(() => {
          offClock = afterWatching(() => stateRef.current === 'loading' && become('late'), LATE);
        }),
        () => offClock(),
      );
      load().then(
        ({ default: Loaded }) => {
          if (!left) cleanups.push(whenFree(() => setCanvas(() => Loaded), patience));
        },
        () => {
          if (!left) become('failed');
        },
      );
    };
    wakeRef.current = wake;
    const look = () => {
      if (woken || prefersReducedMotion()) return;
      if (isNear(box)) wake();
      else cleanups.push(watchView(box, (near) => near && !prefersReducedMotion() && wake(), MARGIN));
    };
    look();
    // The style sheet hides the print as soon as somebody allows motion again, so the piece has to come then too.
    const preference = window.matchMedia(REDUCED_MOTION);
    preference.addEventListener('change', look);
    cleanups.push(() => preference.removeEventListener('change', look));
    return () => {
      left = true;
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [piece, load, patience, become]);

  useEffect(() => {
    if (state === 'late' || state === 'ready' || state === 'failed') boxRef.current?.dispatchEvent(new Event(ARRIVE_EVENT, { bubbles: true }));
  }, [state]);

  const touch = useCallback(() => {
    if (actRef.current) actRef.current();
    else if (evenStill || !prefersReducedMotion()) wakeRef.current();
  }, [evenStill]);

  const onReady = useCallback(
    (act: (() => void) | null) => {
      actRef.current = act;
      if (act) become('ready');
    },
    [become],
  );
  const onFail = useCallback(() => become('failed'), [become]);
  const printed = useCallback(() => stateRef.current === 'late' || prefersReducedMotion(), []);

  return { boxRef, state, Canvas: state === 'failed' ? null : Canvas, printed, touch, onReady, onFail };
}
