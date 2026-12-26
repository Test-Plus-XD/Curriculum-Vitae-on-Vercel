'use client';

import dynamic from 'next/dynamic';
import { useLive } from '../readymade/useLive';

const ReadymadeCanvas = dynamic(() => import('../readymade/ReadymadeCanvas'), { ssr: false });

// The piece of lead type on the landing page, printed through the same halftone pass as the readymades. Like them it is a baked print until
// somebody reaches for it, so the 3D code never competes with the first paint; whoever clicks it before then gets the impression all the same.
export default function LeadType() {
  const { state, live, reach, leave, touch, onReady, onFail } = useLive();

  return (
    <div className="lead-type" data-state={state} onPointerEnter={reach} onPointerLeave={leave} onClick={state === 'ready' ? undefined : touch}>
      {live && <ReadymadeCanvas work="sort" onReady={onReady} onFail={onFail} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
      <img className="readymade-print" src="/images/press/sort.webp" alt="" draggable={false} />
    </div>
  );
}
