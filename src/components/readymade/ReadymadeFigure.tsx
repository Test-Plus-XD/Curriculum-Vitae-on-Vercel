'use client';

import { useTranslations } from 'next-intl';
import { Turn } from '../icons';
import { loadReadymade } from './ahead';
import { useLive } from './useLive';
import type { ReadymadeName } from './works';

interface Props {
  work: ReadymadeName;
  // Catalogue number on the label.
  number: number;
  className?: string;
}

// A "readymade": a 3D object printed as a halftone photomontage cut-out. It comes as soon as it can and makes an entrance of its own; a baked
// print of it is only for whoever cannot have it (see useLive). Its museum label is one line that opens to tell the story on request, with the
// piece's own action beside it. The stage is measured by the page's red shape, so it never moves; what moves is the piece inside. Screen only.
export default function ReadymadeFigure({ work, number, className = '' }: Props) {
  const t = useTranslations('readymade');
  const { boxRef, state, Canvas, printed, touch, onReady, onFail } = useLive(work, loadReadymade);

  return (
    <figure className={`readymade readymade-${work} no-print ${className}`} data-state={state}>
      <div ref={boxRef} className="readymade-stage" data-shape-anchor="" data-cursor="" onClick={state === 'ready' ? undefined : touch}>
        <div className="readymade-piece">
          {Canvas && <Canvas work={work} printed={printed} onReady={onReady} onFail={onFail} />}
          {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
          <img className="readymade-print" loading="lazy" src={`/images/press/${work}.webp`} alt="" draggable={false} />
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
        <button type="button" className="readymade-action" onClick={touch} aria-busy={state === 'loading'}>
          <Turn size={14} />
          {t(`${work}.action`)}
        </button>
      </figcaption>
    </figure>
  );
}
