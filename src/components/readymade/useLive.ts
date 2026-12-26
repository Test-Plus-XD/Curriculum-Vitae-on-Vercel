'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/gsap';
import { onPageSettled, watchView, whenCalm } from '@/lib/reveal';

// How far a three-dimensional figure has come: still its own baked print, on its way, alive, or a print for good because it cannot be drawn here.
export type LiveState = 'waiting' | 'loading' | 'ready' | 'failed';

/// A three-dimensional figure is there from the first moment, as a baked print of itself. Once the page has settled, its frames flow and the
/// figure is near the window, the code of its canvas is fetched, and at the next calm moment the canvas is mounted, which fetches the models.
/// The living piece then takes the print's place in the same pose and starts to move. So the title and the text never wait for it. Under
/// reduced motion there would be nothing to see but the same still, and nothing is fetched.

// Keeps one such figure. `load` fetches its canvas; it has to be the same function every time. `boxRef` goes to the figure's box, and `onReady`
// and `onFail` to the canvas, which is to be mounted while `live` is true. `touch` is the figure's action; if the piece is not alive yet, a
// touch only makes it hurry, because it greets with the same action when it arrives. `evenStill` is for a figure whose action leaves something
// behind: a touch wakes it under reduced motion too.
export function useLive(load: () => Promise<unknown>, { evenStill = false } = {}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const actRef = useRef<(() => void) | null>(null);
  const wokenRef = useRef(false);
  const leaveRef = useRef(() => {});
  const [state, setState] = useState<LiveState>('waiting');
  const [mounted, setMounted] = useState(false);

  // If the code cannot be fetched, because the connection has gone or the site has been deployed anew, the print stays.
  const wake = useCallback(() => {
    if (wokenRef.current) return;
    wokenRef.current = true;
    let left = false;
    leaveRef.current = () => {
      left = true;
    };
    setState('loading');
    load().then(
      () => {
        if (!left) leaveRef.current = whenCalm(() => setMounted(true));
      },
      () => {
        if (!left) setState('failed');
      },
    );
  }, [load]);

  useEffect(() => () => leaveRef.current(), []);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || prefersReducedMotion()) return;
    let offView = () => {};
    let offCalm = () => {};
    // Not while a page change or the opening has the window: one WebGL scene at a time.
    const offSettled = onPageSettled(() => {
      offView = watchView(
        box,
        (near) => {
          if (!near) return;
          offView();
          offCalm = whenCalm(wake);
        },
        '400px 0px',
      );
    });
    return () => {
      offSettled();
      offView();
      offCalm();
    };
  }, [wake]);

  const touch = useCallback(() => {
    if (actRef.current) actRef.current();
    else if (evenStill || !prefersReducedMotion()) wake();
  }, [evenStill, wake]);

  const onReady = useCallback((act: (() => void) | null) => {
    actRef.current = act;
    if (act) setState('ready');
  }, []);
  const onFail = useCallback(() => setState('failed'), []);

  return { boxRef, state, live: mounted && state !== 'failed', touch, onReady, onFail };
}
