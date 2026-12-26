'use client';

import dynamic from 'next/dynamic';
import { useLive } from '../readymade/useLive';

const loadCanvas = () => import('../readymade/ReadymadeCanvas');
const ReadymadeCanvas = dynamic(loadCanvas, { ssr: false });

// The piece of lead type on the landing page, printed through the same halftone pass as the readymades. Like them it is a baked print until
// the live one is ready. It greets by printing 字, and prints it again wherever it is clicked; under reduced motion a click wakes it, because
// an impression is a thing and not a movement.
export default function LeadType() {
  const { boxRef, state, live, touch, onReady, onFail } = useLive(loadCanvas, { evenStill: true });

  return (
    <div ref={boxRef} className="lead-type" data-state={state} onClick={state === 'ready' ? undefined : touch}>
      {live && <ReadymadeCanvas work="sort" onReady={onReady} onFail={onFail} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
      <img className="readymade-print" src="/images/press/sort.webp" alt="" draggable={false} />
    </div>
  );
}
