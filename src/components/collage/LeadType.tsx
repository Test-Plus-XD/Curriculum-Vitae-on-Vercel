'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { isOpening, onPageSettled } from '@/lib/reveal';

const loadCanvas = () => import('../readymade/ReadymadeCanvas');
const ReadymadeCanvas = dynamic(loadCanvas, { ssr: false });

/**
 * The piece of lead type on the landing page, printed through the same halftone pass as the readymades. A baked print
 * stands in until the page has settled and the live one is drawn, so the 3D code never competes with the first paint or
 * the opening's last frames; while the opening plays, only the code is fetched.
 */
export default function LeadType() {
  const [state, setState] = useState<'waiting' | 'loading' | 'ready' | 'failed'>('waiting');

  useEffect(() => {
    let timer = 0;
    if (isOpening()) timer = window.setTimeout(() => void loadCanvas().catch(() => {}), 1500);
    const offSettled = onPageSettled(() => {
      timer = window.setTimeout(() => setState('loading'), 500);
    });
    return () => {
      offSettled();
      clearTimeout(timer);
    };
  }, []);

  const onReady = useCallback((act: (() => void) | null) => {
    if (act) setState('ready');
  }, []);
  const onFail = useCallback(() => setState('failed'), []);

  return (
    <div className="lead-type" data-state={state}>
      {(state === 'loading' || state === 'ready') && <ReadymadeCanvas work="sort" onReady={onReady} onFail={onFail} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
      <img className="readymade-print" src="/images/press/sort.webp" alt="" draggable={false} />
    </div>
  );
}
