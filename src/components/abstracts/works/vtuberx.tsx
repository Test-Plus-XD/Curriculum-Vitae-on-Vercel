'use client';

import { gsap } from '@/lib/gsap';
import { bi, pick } from '@/lib/i18n-text';
import Label from '../Label';
import AbstractStage, { type AbstractSelector } from '../stage';
import { PRESS } from '../../posters/press';

const LABEL = bi(
  'Six Cantonese tones are read from a line of text, and a simple black head with two ears rises and dips with each one; one mood at strength 0.8 then fills the face, posture and gesture bars to the same length.',
  '從一行文字讀出廣東話六個聲調，一個帶雙耳的簡單黑色頭像隨每個聲調升降；其後一種強度為 0.8 的語氣，把表情、姿勢及手勢三條長條填到相同長度。',
);
const CAPTION = bi(
  'One syllable, six tones, six meanings. Her head follows the tune, and one mood sets everything else.',
  '同一音節，六個聲調，六個意思。頭部隨音調起伏，其餘一切由同一語氣決定。',
);

// The textbook set for the syllable “si”: poem, history, try, time, market, matter. Each has a [start, end] pitch level.
const TONES = [
  { character: '詩', start: 5, end: 5 },
  { character: '史', start: 2, end: 5 },
  { character: '試', start: 3, end: 3 },
  { character: '時', start: 2, end: 1 },
  { character: '市', start: 2, end: 3 },
  { character: '事', start: 2, end: 2 },
] as const;
const FIRST_X = 34;
const PITCH_X = 61;
const STROKE_LENGTH = 44;
// When the reading starts and how long each syllable lasts, in seconds. Slower than speech, so a visitor can follow it.
const READ_START = 1.3;
const SYLLABLE = 0.72;
// The three outputs that share one mood; each bar is 80% full.
const OUTPUTS = [bi('FACE', '表情'), bi('POSTURE', '姿勢'), bi('GESTURE', '手勢')];
const BAR_LENGTH = 118;

// Turns a pitch level into a height on the drawing.
const levelY = (level: number) => 196 - (level - 1) * 33;
// Turns a pitch level into how far the head moves from rest, upwards for high tones.
const headY = (level: number) => (3 - level) * 11;

// One loop. The five pitch lines and the characters appear, then a red marker reads the tones from left to right:
// each stroke is drawn as it is reached while the head glides to the same height and the mouth opens once. When the
// line ends the head settles, and the mood fills all three bars together, which is the point of a single mood.
function build(q: AbstractSelector) {
  const timeline = gsap.timeline({ repeat: -1, repeatDelay: 1.4, defaults: { ease: 'power2.out' } });
  const head = q('.head');
  const mouth = q('.mouth');
  timeline.fromTo(q('.level'), { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.7, stagger: 0.06, ease: 'power1.inOut' }, 0);
  timeline.fromTo(q('.character'), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, stagger: 0.07 }, 0.35);
  timeline.fromTo(head, { scale: 0, svgOrigin: '524 126' }, { scale: 1, svgOrigin: '524 126', duration: 0.7, ease: 'back.out(1.6)' }, 0.4);
  timeline.fromTo(q('.reader'), { opacity: 0 }, { opacity: 1, duration: 0.15 }, READ_START - 0.15);
  timeline.fromTo(q('.reader'), { x: 0 }, { x: PITCH_X * TONES.length, duration: SYLLABLE * TONES.length, ease: 'none' }, READ_START);
  timeline.to(q('.reader'), { opacity: 0, duration: 0.2 }, READ_START + SYLLABLE * TONES.length);
  TONES.forEach((tone, index) => {
    const start = READ_START + index * SYLLABLE;
    timeline.fromTo(q('.tone')[index], { drawSVG: '0%' }, { drawSVG: '100%', duration: SYLLABLE * 0.72, ease: 'none' }, start);
    timeline.to(head, { y: headY(tone.start), duration: SYLLABLE * 0.35, ease: 'sine.inOut' }, start);
    timeline.to(head, { y: headY(tone.end), duration: SYLLABLE * 0.6, ease: 'sine.inOut' }, start + SYLLABLE * 0.38);
    timeline.fromTo(mouth, { scaleY: 0.25, transformOrigin: '50% 50%' }, { scaleY: 1, transformOrigin: '50% 50%', duration: SYLLABLE * 0.3, immediateRender: index === 0 }, start);
    timeline.to(mouth, { scaleY: 0.25, duration: SYLLABLE * 0.35, ease: 'power1.in' }, start + SYLLABLE * 0.5);
  });
  const settled = READ_START + SYLLABLE * TONES.length;
  timeline.to(head, { y: 0, duration: 0.6, ease: 'sine.inOut' }, settled);
  timeline.fromTo(q('.output'), { opacity: 0.25 }, { opacity: 1, duration: 0.3 }, settled + 0.2);
  timeline.fromTo(q('.fill'), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, transformOrigin: '0% 50%', duration: 0.9, ease: 'power3.inOut' }, settled + 0.3);
  timeline.to(head, { rotation: -9, svgOrigin: '524 126', duration: 0.9, ease: 'power3.inOut' }, settled + 0.3);
  timeline.to(mouth, { scaleY: 1, duration: 0.5 }, settled + 0.6);
  // Hold the finished frame before the loop restarts.
  timeline.to({}, { duration: 1.2 });
  return timeline;
}

// The drawing, in a 640 by 360 box and fully visible as written. On the left, six thick strokes on a five-line pitch
// scale, each above its character. On the right, a head made of a disc, two triangles and a red bar, never the real
// character art. Along the bottom, three bars filled to the same 80%.
export default function Abstract({ locale }: { locale: string }) {
  return (
    <AbstractStage label={pick(LABEL, locale)} caption={pick(CAPTION, locale)} build={build}>
      <rect width="640" height="360" fill={PRESS.paper} />
      <polygon points="0,360 640,262 640,360" fill={PRESS.newsprint} />
      <g stroke={PRESS.ink} strokeWidth="1.5" strokeOpacity="0.35">
        {[1, 2, 3, 4, 5].map((level) => (
          <path key={level} className="level" d={`M26 ${levelY(level)}H398`} />
        ))}
      </g>
      <g fill="none" strokeWidth="13">
        {TONES.map((tone, index) => (
          <path
            key={tone.character}
            className="tone"
            d={`M${FIRST_X + index * PITCH_X} ${levelY(tone.start)}L${FIRST_X + index * PITCH_X + STROKE_LENGTH} ${levelY(tone.end)}`}
            stroke={PRESS.ink}
          />
        ))}
      </g>
      <g fontSize="25" fontWeight="700" textAnchor="middle" fill={PRESS.ink} lang="zh-HK">
        {TONES.map((tone, index) => (
          <Label key={tone.character} className="character" x={FIRST_X + STROKE_LENGTH / 2 + index * PITCH_X} y="236">
            {tone.character}
          </Label>
        ))}
      </g>
      <rect className="reader" x="30" y="50" width="4" height="196" fill={PRESS.red} opacity="0" />
      <g className="head">
        <polygon points="466,96 458,20 510,62" fill={PRESS.ink} />
        <polygon points="582,96 590,20 538,62" fill={PRESS.ink} />
        <circle cx="524" cy="126" r="66" fill={PRESS.ink} />
        <polygon points="452,206 586,34 602,46 468,218" fill={PRESS.red} />
        <circle cx="497" cy="112" r="9" fill={PRESS.paper} />
        <circle cx="554" cy="126" r="9" fill={PRESS.paper} />
        <ellipse className="mouth" cx="532" cy="160" rx="13" ry="10" fill={PRESS.paper} />
      </g>
      {OUTPUTS.map((output, index) => (
        <g key={output.en} className="output" transform={`translate(${34 + index * 150} 296)`}>
          <Label className="poster-display" fontSize="13" fill={PRESS.ink}>
            {pick(output, locale)}
          </Label>
          <rect y="11" width={BAR_LENGTH} height="16" fill={PRESS.paper} stroke={PRESS.ink} strokeWidth="2" />
          <rect className="fill" y="11" width={BAR_LENGTH * 0.8} height="16" fill={PRESS.red} />
        </g>
      ))}
      <Label className="poster-display" x="606" y="324" fontSize="36" textAnchor="end" fill={PRESS.ink}>
        0.8
      </Label>
    </AbstractStage>
  );
}
