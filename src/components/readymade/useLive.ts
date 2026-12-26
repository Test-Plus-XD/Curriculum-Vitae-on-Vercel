'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { onPageSettled } from '@/lib/reveal';

// How far a three-dimensional figure has come: still its own baked print, on its way, alive, or a print for good because there is no WebGL.
export type LiveState = 'waiting' | 'loading' | 'ready' | 'failed';

// How long a pointer has to stay on a figure before it counts as reaching for it, in milliseconds. One that only passes by asks for nothing.
const REACH_MS = 120;

/// The three-dimensional figures are paper until somebody reaches for them. Each one shows a baked print of itself from the first
/// moment, and only a pointer that rests on it, a tap or the keyboard's focus fetches three.js and the models. So a visitor who
/// comes to read pays nothing for them, and whoever touches one finds it alive.

// Keeps one such figure. `reach` and `leave` belong to its box, `touch` is its action: at once if the figure is alive, otherwise as soon
// as it is, so that nobody has to ask twice. `onReady` and `onFail` go to the canvas, which is to be mounted while `live` is true.
export function useLive() {
  const [state, setState] = useState<LiveState>('waiting');
  const actRef = useRef<(() => void) | null>(null);
  const askedRef = useRef(false);
  const timerRef = useRef(0);
  const offSettledRef = useRef(() => {});

  // Never while a page change or the opening has the window: one WebGL scene at a time.
  const wake = useCallback(() => {
    offSettledRef.current();
    offSettledRef.current = onPageSettled(() => setState((now) => (now === 'waiting' ? 'loading' : now)));
  }, []);

  // A finger that scrolls past touches many things, so only a mouse or a pen reaches for a figure without pressing it.
  const reach = useCallback(
    (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(wake, REACH_MS);
    },
    [wake],
  );
  const leave = useCallback(() => clearTimeout(timerRef.current), []);

  const touch = useCallback(() => {
    if (actRef.current) {
      actRef.current();
      return;
    }
    askedRef.current = true;
    wake();
  }, [wake]);

  const onReady = useCallback((act: (() => void) | null) => {
    actRef.current = act;
    if (!act) return;
    setState('ready');
    if (askedRef.current) act();
    askedRef.current = false;
  }, []);
  const onFail = useCallback(() => setState('failed'), []);

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      offSettledRef.current();
    },
    [],
  );

  return { state, live: state === 'loading' || state === 'ready', wake, reach, leave, touch, onReady, onFail };
}
