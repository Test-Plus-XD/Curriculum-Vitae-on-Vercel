'use client';

import { bi, pick } from '@/lib/i18n-text';
import Label from '../abstracts/Label';
import { HalftoneField, PRESS, PosterSheet } from './press';

/// Draws the six Cantonese tones as the poster's only subject. Each tone is one thick stroke on the five-level
/// scale that linguists use (5 is the highest pitch, 1 the lowest), and the strokes run into a barred ring: the Ø of
/// NØXELIA, with two ears, standing in for a character who is never shown.

// The six tone contours as [start level, end level].
const TONES: [start: number, end: number][] = [[5, 5], [2, 5], [3, 3], [2, 1], [2, 3], [2, 2]];
const FIRST_X = 30;
const PITCH_X = 52;
const STROKE_LENGTH = 40;

// Turns a pitch level into a height on the sheet.
const levelY = (level: number) => 268 - (level - 1) * 42;

const CAPTION = bi('SIX TONES MOVE HER HEAD', '六個聲調 帶動頭部');
const LABEL = bi(
  'Constructivist poster of a Cantonese AI VTuber’s motion engine: the six tones of Cantonese, drawn as thick rising, level and falling strokes, lead to a black ring with two ears and a red bar across it, like the letter Ø.',
  '構成主義海報，描繪廣東話 AI VTuber 的動作引擎：廣東話六個聲調化為粗線，或升、或平、或降，引向一個帶有雙耳的黑色圓環，環上橫過一道紅色斜杠，形如字母 Ø。',
);

/// The symbol replaces the portrait on purpose. The repository is private, so no character art appears, and the
/// strokes carry the actual idea of the project: the tune of a sentence is read from its words and becomes movement.
export default function VtuberxPoster({ locale }: { locale: string }) {
  return (
    <PosterSheet label={pick(LABEL, locale)}>
      <path d="M0 360L640 214V360Z" fill={PRESS.kraft} />
      <HalftoneField x={352} y={306} columns={22} rows={4} step={14} fill={PRESS.ink} />
      <g stroke={PRESS.ink} strokeWidth={1.5} opacity={0.35}>
        {[1, 2, 3, 4, 5].map((level) => (
          <path key={level} d={`M22 ${levelY(level)}H346`} />
        ))}
      </g>
      <g strokeWidth={17} fill="none">
        {TONES.map(([start, end], index) => {
          const x = FIRST_X + index * PITCH_X;
          return <path key={x} d={`M${x} ${levelY(start)}L${x + STROKE_LENGTH} ${levelY(end)}`} stroke={index === 1 ? PRESS.red : PRESS.ink} />;
        })}
      </g>
      <g className="poster-display" fontSize={17} fill={PRESS.ink} textAnchor="middle">
        {TONES.map((_, index) => (
          <Label key={index} x={FIRST_X + STROKE_LENGTH / 2 + index * PITCH_X} y={306}>
            {index + 1}
          </Label>
        ))}
      </g>
      <path d="M384 136L376 14L468 78Z" fill={PRESS.ink} />
      <path d="M598 136L606 14L514 78Z" fill={PRESS.ink} />
      <circle cx={491} cy={176} r={98} fill={PRESS.paper} stroke={PRESS.ink} strokeWidth={42} />
      <path d="M356 330L604 0H640V20L392 350Z" fill={PRESS.red} />
      <Label x={22} y={42} className="poster-type" fontSize={21} fill={PRESS.ink}>
        {pick(CAPTION, locale)}
      </Label>
    </PosterSheet>
  );
}
