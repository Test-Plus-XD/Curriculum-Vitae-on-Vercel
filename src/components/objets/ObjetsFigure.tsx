'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useLive } from '../readymade/useLive';
import Stamp from '../collage/Stamp';
import { TAG_NUMBERS } from '@/lib/outlines';
import { FOUND_OBJECTS } from './objects';

const ObjetsCanvas = dynamic(() => import('./ObjetsCanvas'), { ssr: false });

interface Props {
  className?: string;
}

// The found-object mobile: four hung readymades printed as halftone cut-outs, on a wire drawn in the page. Baked prints of the four hang there
// until somebody reaches for them, and stay for good if WebGL is unavailable (see useLive). Screen only.
export default function ObjetsFigure({ className = '' }: Props) {
  const t = useTranslations('objets');
  const { state, live, reach, leave, touch, onReady, onFail } = useLive();
  const catalogue = FOUND_OBJECTS.map((o, i) => `№ ${i + 1} ${t(`names.${o.key}`)}`).join(' · ');

  return (
    <figure className={`objets no-print ${className}`} data-state={state} aria-label={t('label')} data-shape="sun">
      <div className="objets-stage" data-shape-anchor="" onPointerEnter={reach} onPointerLeave={leave} onClick={state === 'ready' ? undefined : touch}>
        <svg className="objets-rig" viewBox="0 0 800 430" preserveAspectRatio="none" aria-hidden="true">
          <path className="objets-arm" d="M -20 26 C 220 16, 560 34, 820 20" />
          <rect className="objets-tape" data-tape="" x={-8} y={19} width={30} height={15} transform="rotate(-4 7 27)" />
          <rect className="objets-tape" data-tape="" x={772} y={18} width={30} height={15} transform="rotate(3 787 26)" />
          {FOUND_OBJECTS.map((object, i) => {
            const x = 110 + i * 193;
            const tagY = 138 + (i % 3) * 30;
            return (
              <g key={object.key}>
                <rect className="objets-clamp" data-clamp="" x={x - 4} y={21} width={8} height={11} />
                <line className="objets-string" data-sling="" x1={x} y1={26} x2={x} y2={118} />
                <g className="objets-tag" data-sling-tag="" transform={`translate(${x} ${tagY}) rotate(-4)`}>
                  <rect x={-27} y={-14} width={54} height={27} />
                  <path d={TAG_NUMBERS[i]} />
                </g>
              </g>
            );
          })}
        </svg>
        {live && <ObjetsCanvas onReady={onReady} onFail={onFail} />}
        <div className="objets-prints" aria-hidden="true">
          {FOUND_OBJECTS.map((object) => (
            // eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size
            <img key={object.key} src={`/images/press/${object.key}.webp`} alt="" loading="lazy" draggable={false} />
          ))}
        </div>
        <Stamp
          className="objets-stamp"
          ring={t('stampRing')}
          centre={t('stampCentre')}
          sub={t('stampSub')}
          size={124}
          rotate={-13}
        />
      </div>
      <figcaption className="readymade-label objets-label">
        <details className="readymade-details">
          <summary>
            <span className="readymade-kicker">{t('series')}</span>{' '}
            <span className="readymade-title font-title">{t('label')}</span>
          </summary>
          <p className="readymade-artist">{t('after')}</p>
          <p className="readymade-note">{t('note')}</p>
          <p className="readymade-note">{catalogue}</p>
        </details>
        <p className="objets-hint">{t('swingHint')}</p>
      </figcaption>
    </figure>
  );
}
