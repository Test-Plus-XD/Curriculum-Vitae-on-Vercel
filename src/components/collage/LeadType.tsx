'use client';

import { loadReadymade } from '../readymade/ahead';
import { useLive } from '../readymade/useLive';

// The piece of lead type on the landing page, printed through the same halftone pass as the readymades. It falls onto the poster and prints 字,
// and prints it again wherever it is clicked. Under reduced motion a baked print of it stands there, and a click wakes it, because an impression
// is a thing and not a movement.
export default function LeadType() {
  const { boxRef, state, Canvas, printed, touch, onReady, onFail } = useLive('sort', loadReadymade, { evenStill: true });

  return (
    <div ref={boxRef} className="lead-type" data-state={state} onClick={state === 'ready' ? undefined : touch}>
      {Canvas && <Canvas work="sort" printed={printed} onReady={onReady} onFail={onFail} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
      <img className="readymade-print" loading="lazy" src="/images/press/sort.webp" alt="" draggable={false} />
    </div>
  );
}
