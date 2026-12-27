'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { loadMobile } from '../readymade/ahead';
import { useLive } from '../readymade/useLive';
import Stamp from '../collage/Stamp';
import { TAG_NUMBERS } from '@/lib/outlines';
import { FOUND_OBJECTS } from './objects';
import { bakedEnds, layOut, takeRig, wirePath } from './rig';

// It stands far down the page, so its canvas can wait for a moment in which nobody scrolls.
const PATIENCE = 3000;

// The stage that the server draws the rig for, in the proportions of the wide one.
const WIDTH = 1050;
const HEIGHT = 500;

interface Props {
  className?: string;
}

// The found-object mobile: four hung readymades printed as halftone cut-outs, on a wire drawn in the page. The wire is empty until the live ones
// are let down from it; a baked print of the four is only for whoever cannot have them (see useLive). Screen only.
export default function ObjetsFigure({ className = '' }: Props) {
  const t = useTranslations('objets');
  const { boxRef, state, Canvas, printed, touch, onReady, onFail } = useLive('mobile', loadMobile, { patience: PATIENCE });
  const rigRef = useRef<SVGSVGElement>(null);

  // Until the live mobile takes the rig over, its strings are tied to the baked print, in a stage of any size.
  useEffect(() => {
    const [rig, box] = [rigRef.current, boxRef.current];
    if (!rig || !box || state === 'ready') return;
    const tie = takeRig(rig);
    const watcher = new ResizeObserver(() => tie(box.clientWidth, box.clientHeight, bakedEnds(box.clientWidth, box.clientHeight)));
    watcher.observe(box);
    return () => watcher.disconnect();
  }, [boxRef, state]);

  const catalogue = FOUND_OBJECTS.map((o, i) => `№ ${i + 1} ${t(`names.${o.key}`)}`).join(' · ');

  return (
    <figure className={`objets no-print ${className}`} data-state={state} aria-label={t('label')} data-shape="sun">
      <div ref={boxRef} className="objets-stage" data-shape-anchor="" onClick={state === 'ready' ? undefined : touch}>
        <svg ref={rigRef} className="objets-rig" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          <path className="objets-arm" d={wirePath(WIDTH, HEIGHT)} />
          <rect className="objets-tape" data-tape="" x={-8} y={HEIGHT * 0.06 - 7} width={30} height={15} transform="rotate(-4 7 27)" />
          <rect className="objets-tape" data-tape="" x={WIDTH - 28} y={HEIGHT * 0.06 - 8} width={30} height={15} />
          {layOut(HEIGHT, bakedEnds(WIDTH, HEIGHT)).map(({ x, wire, end, tag }, i) => (
            <g key={FOUND_OBJECTS[i].key}>
              <rect className="objets-clamp" data-clamp="" x={x - 4} y={wire - 5} width={8} height={11} />
              <line className="objets-string" data-sling="" x1={x} y1={wire} x2={x} y2={end} />
              <g className="objets-tag" data-sling-tag="" transform={`translate(${x} ${tag}) rotate(-4)`}>
                <rect x={-27} y={-14} width={54} height={27} />
                <path d={TAG_NUMBERS[i]} />
              </g>
            </g>
          ))}
        </svg>
        {Canvas && <Canvas printed={printed} onReady={onReady} onFail={onFail} />}
        <picture className="objets-prints" aria-hidden="true">
          <source media="(max-width: 671px)" srcSet="/images/press/mobile-narrow.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
          <img loading="lazy" src="/images/press/mobile-wide.webp" alt="" draggable={false} />
        </picture>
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
