'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Turn } from '../icons';
import { useLive } from './useLive';
import type { ReadymadeName } from './works';

const ReadymadeCanvas = dynamic(() => import('./ReadymadeCanvas'), { ssr: false });

interface Props {
  work: ReadymadeName;
  // Catalogue number on the label.
  number: number;
  className?: string;
}

// A "readymade": a 3D object printed as a halftone photomontage cut-out. It is a baked print of itself until somebody reaches for it, and
// stays one for good if WebGL is unavailable (see useLive). Its museum label is one line that opens to tell the story on request, with the
// piece's own action beside it. The stage is measured by the page's red shape, so it never moves; what moves is the piece inside. Screen only.
export default function ReadymadeFigure({ work, number, className = '' }: Props) {
  const t = useTranslations('readymade');
  const { state, live, wake, reach, leave, touch, onReady, onFail } = useLive();

  return (
    <figure className={`readymade readymade-${work} no-print ${className}`} data-state={state} onPointerEnter={reach} onPointerLeave={leave}>
      <div className="readymade-stage" data-shape-anchor="" data-cursor="" onClick={state === 'ready' ? undefined : touch}>
        <div className="readymade-piece">
          {live && <ReadymadeCanvas work={work} onReady={onReady} onFail={onFail} />}
          {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
          <img className="readymade-print" src={`/images/press/${work}.webp`} alt="" draggable={false} />
        </div>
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
        <button type="button" className="readymade-action" onClick={touch} onFocus={wake} aria-busy={state === 'loading'}>
          <Turn size={14} />
          {t(`${work}.action`)}
        </button>
      </figcaption>
    </figure>
  );
}
