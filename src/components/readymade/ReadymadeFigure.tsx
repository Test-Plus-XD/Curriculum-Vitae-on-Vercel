'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Turn } from '../icons';
import { onPageSettled } from '@/lib/reveal';
import type { ReadymadeName } from './works';

const ReadymadeCanvas = dynamic(() => import('./ReadymadeCanvas'), { ssr: false });

type State = 'waiting' | 'loading' | 'ready' | 'failed';

interface Props {
  work: ReadymadeName;
  /** Catalogue number on the label. */
  number: number;
  className?: string;
}

/**
 * A "readymade": a 3D object printed as a halftone photomontage cut-out. Its museum label is one line that opens to tell
 * the story on request, with the piece's own action beside it. The WebGL code
 * (and three.js) is only fetched once the page is idle and the figure is near the viewport; until then a
 * baked print of the same piece stands in, and stays for good if WebGL is unavailable. Screen only.
 */
export default function ReadymadeFigure({ work, number, className = '' }: Props) {
  const t = useTranslations('readymade');
  const stageRef = useRef<HTMLDivElement>(null);
  const actRef = useRef<(() => void) | null>(null);
  const [state, setState] = useState<State>('waiting');

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idle = 0;
    let timer = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const go = () => setState((s) => (s === 'waiting' ? 'loading' : s));
        if (w.requestIdleCallback) idle = w.requestIdleCallback(go, { timeout: 1200 });
        else timer = window.setTimeout(go, 400);
      },
      { rootMargin: '400px 0px' },
    );
    // Not while a page transition covers the page, nor until the opening has finished: one WebGL scene at a time.
    const offReveal = onPageSettled(() => io.observe(el));
    return () => {
      offReveal();
      io.disconnect();
      if (idle) w.cancelIdleCallback?.(idle);
      clearTimeout(timer);
    };
  }, []);

  const onReady = useCallback((act: (() => void) | null) => {
    actRef.current = act;
    if (act) setState('ready');
  }, []);
  const onFail = useCallback(() => setState('failed'), []);

  return (
    <figure className={`readymade readymade-${work} no-print ${className}`} data-state={state}>
      <div ref={stageRef} className="readymade-stage" data-shape-anchor="" data-cursor="">
        {(state === 'loading' || state === 'ready') && <ReadymadeCanvas work={work} onReady={onReady} onFail={onFail} />}
        {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
        <img className="readymade-print" src={`/images/press/${work}.webp`} alt="" draggable={false} />
      </div>
      <figcaption className="readymade-label">
        <details className="readymade-details">
          <summary>
            <span className="readymade-kicker">{t('series', { number })}</span>{' '}
            <span className="readymade-title font-title">{t(`${work}.title`)}</span>
          </summary>
          <p className="readymade-artist">{t(`${work}.artist`)}</p>
          <p className="readymade-note">{t(`${work}.note`)}</p>
        </details>
        <button type="button" className="readymade-action" onClick={() => actRef.current?.()} disabled={state !== 'ready'}>
          <Turn size={14} />
          {t(`${work}.action`)}
        </button>
      </figcaption>
    </figure>
  );
}
