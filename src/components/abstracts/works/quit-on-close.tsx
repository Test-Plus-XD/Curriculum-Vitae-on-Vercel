'use client';

import { gsap } from '@/lib/gsap';
import { bi, pick } from '@/lib/i18n-text';
import Label from '../Label';
import AbstractStage, { type AbstractSelector } from '../stage';
import { PRESS } from '../../posters/press';

const LABEL = bi(
  'Three small screens. On the first, a pointer closes an app’s only window and the light under its icon goes out. On the second, it closes one of two windows and the light stays on. On the third, it opens an app whose window grows to fill the screen, as it was last used.',
  '三個小屏幕。第一個屏幕上，指標關閉程式唯一的視窗，圖示下的指示燈隨即熄滅；第二個屏幕上，指標關閉兩個視窗的其中一個，指示燈仍然亮著；第三個屏幕上，指標開啟一個程式，其視窗擴大至佔滿屏幕，一如上次使用時的樣子。',
);
const CAPTION = bi(
  'Close the last window and the app quits. Close one of two and it stays. Reopen it, and full screen comes back.',
  '關閉最後一個視窗，程式便結束；關閉兩個的其中一個，程式會留下；重新開啟時，便會回到全螢幕。',
);

// The three screens, left to right, and what each one shows.
const SCREENS = [24, 230, 436];
const WIDTH = 180;
const TITLES = [bi('LAST WINDOW', '最後一個視窗'), bi('ONE OF TWO', '兩個的其中一個'), bi('OPEN AGAIN', '重新開啟')];
const RESULTS = [bi('QUITS', '結束'), bi('STAYS', '留下'), bi('FULL SCREEN', '全螢幕')];
// When the pointer presses each of its three targets, in seconds.
const PRESSES = [1.7, 3.9, 6.1];
// Where the pointer has to be: the two red buttons, then the third icon.
const TARGETS = [{ x: 60, y: 101 }, { x: 292, y: 121 }, { x: 526, y: 262 }];

// One loop. The pointer goes from screen to screen and presses one thing on each; the window answers, then the light
// under the icon, then the word that names the result. Everything returns to the finished frame before the loop closes.
function build(q: AbstractSelector) {
  const timeline = gsap.timeline({ repeat: -1, repeatDelay: 1.6, defaults: { ease: 'power2.out' } });
  const pointer = q('.pointer');
  const lights = q('.light');
  const results = q('.result');
  timeline.fromTo(q('.screen'), { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.09 }, 0);
  timeline.fromTo(q('.open'), { scale: 0, opacity: 1, transformOrigin: '0% 0%' }, { scale: 1, opacity: 1, transformOrigin: '0% 0%', duration: 0.45, stagger: 0.12, ease: 'back.out(1.5)' }, 0.45);
  timeline.fromTo(q('.ghost'), { opacity: 0 }, { opacity: 0, duration: 0.01 }, 0);
  timeline.fromTo(q('.kept'), { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, transformOrigin: '50% 50%', duration: 0.45, ease: 'back.out(1.5)' }, 0.5);
  timeline.fromTo(q('.full'), { opacity: 0 }, { opacity: 0, duration: 0.01 }, 0);
  timeline.fromTo(lights, { opacity: (index) => (index === 2 ? 0 : 1) }, { opacity: (index) => (index === 2 ? 0 : 1), duration: 0.01 }, 0);
  timeline.fromTo(results, { opacity: 0 }, { opacity: 0, duration: 0.01 }, 0);

  timeline.fromTo(pointer, { x: 300, y: 400, opacity: 1 }, { x: TARGETS[0].x, y: TARGETS[0].y, opacity: 1, duration: 0.8, ease: 'power3.inOut' }, PRESSES[0] - 0.9);
  timeline.to(pointer, { x: TARGETS[1].x, y: TARGETS[1].y, duration: 0.8, ease: 'power3.inOut' }, PRESSES[1] - 0.9);
  timeline.to(pointer, { x: TARGETS[2].x, y: TARGETS[2].y, duration: 0.8, ease: 'power3.inOut' }, PRESSES[2] - 0.9);
  PRESSES.forEach((press, index) => {
    timeline.to(pointer, { scale: 0.8, transformOrigin: '0% 0%', duration: 0.09, yoyo: true, repeat: 1 }, press);
    timeline.fromTo(results[index], { opacity: 0, scale: 1.9, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, transformOrigin: '50% 50%', duration: 0.28, ease: 'power4.in', immediateRender: false }, press + 0.75);
  });

  // The first two windows fall into the button that closed them, leaving a dashed outline where they stood.
  [0, 1].forEach((index) => {
    timeline.to(q('.open')[index], { scale: 0, duration: 0.32, ease: 'power3.in' }, PRESSES[index] + 0.1);
    timeline.to(q('.ghost')[index], { opacity: 1, duration: 0.2 }, PRESSES[index] + 0.4);
  });
  // Only the first app has nothing left, so only its light goes out. The second one's gives a small beat instead.
  timeline.to(lights[0], { opacity: 0.14, duration: 0.25, ease: 'steps(3)' }, PRESSES[0] + 0.5);
  timeline.to(lights[1], { scale: 1.7, transformOrigin: '50% 50%', duration: 0.16, yoyo: true, repeat: 1 }, PRESSES[1] + 0.5);
  timeline.to(q('.kept'), { x: -8, y: -8, duration: 0.45, ease: 'back.out(2)' }, PRESSES[1] + 0.45);
  timeline.to(lights[2], { opacity: 1, duration: 0.15 }, PRESSES[2] + 0.12);
  // The third window opens at an ordinary size, settles, and is then put back into full screen.
  timeline.fromTo(q('.full'), { opacity: 1, scale: 0, svgOrigin: `${SCREENS[2] + WIDTH / 2} 150` }, { opacity: 1, scale: 0.56, svgOrigin: `${SCREENS[2] + WIDTH / 2} 150`, duration: 0.35, ease: 'back.out(1.6)', immediateRender: false }, PRESSES[2] + 0.2);
  timeline.to(q('.full'), { scale: 1, duration: 0.5, ease: 'expo.inOut' }, PRESSES[2] + 0.72);
  timeline.to(pointer, { x: 600, y: 420, duration: 0.7, ease: 'power2.in' }, PRESSES[2] + 1.1);
  timeline.to({}, { duration: 1 });
  return timeline;
}

// A small window: a black title bar with a red button, over a sheet of paper.
function Window({ x, y, width, height, className, closed = false }: { x: number; y: number; width: number; height: number; className: string; closed?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={className} opacity={closed ? 0 : 1}>
        <rect width={width} height={height} fill={PRESS.paper} stroke={PRESS.ink} strokeWidth="3" />
        <rect width={width} height="21" fill={PRESS.ink} />
        <circle cx="13" cy="10.5" r="6.5" fill={PRESS.red} />
        <circle cx="31" cy="10.5" r="4" fill={PRESS.paper} />
        <circle cx="44" cy="10.5" r="4" fill={PRESS.paper} />
        <path d={`M12 ${height - 34}H${width * 0.7}M12 ${height - 20}H${width * 0.5}`} stroke={PRESS.kraft} strokeWidth="6" />
      </g>
    </g>
  );
}

// The drawing, in a 640 by 360 box and fully visible as written: three screens after the event. Dashed outlines mark the
// windows that have closed, the red dot under each icon is the light of a running app, and the first one is out.
export default function Abstract({ locale }: { locale: string }) {
  return (
    <AbstractStage label={pick(LABEL, locale)} caption={pick(CAPTION, locale)} build={build}>
      <rect width="640" height="360" fill={PRESS.paper} />
      <polygon points="0,360 640,286 640,360" fill={PRESS.newsprint} />
      {SCREENS.map((x, index) => (
        <g key={x} className="screen">
          <Label className="poster-display" x={x} y="42" fontSize="14" fill={PRESS.ink}>
            {`${index + 1}  ${pick(TITLES[index], locale)}`}
          </Label>
          <rect x={x} y="58" width={WIDTH} height="184" fill={PRESS.newsprint} stroke={PRESS.ink} strokeWidth="4" />
          <rect x={x + WIDTH / 2 - 21} y="256" width="42" height="42" fill={index === 2 ? PRESS.red : PRESS.ink} />
          <path d={`M${x + WIDTH / 2 - 10} 277H${x + WIDTH / 2 + 10}M${x + WIDTH / 2} 267V287`} stroke={PRESS.paper} strokeWidth="5" />
          <circle className="light" cx={x + WIDTH / 2} cy="309" r="5" fill={PRESS.red} opacity={index === 0 ? 0.14 : 1} />
        </g>
      ))}
      <g fill="none" stroke={PRESS.ink} strokeWidth="2.5" strokeDasharray="7 6">
        <rect className="ghost" x="48" y="90" width="130" height="112" />
        <rect className="ghost" x="280" y="110" width="112" height="104" />
      </g>
      <Window x={254} y={82} width={112} height={104} className="kept" />
      <Window x={48} y={90} width={130} height={112} className="open" closed />
      <Window x={280} y={110} width={112} height={104} className="open" closed />
      <Window x={SCREENS[2]} y={58} width={WIDTH} height={184} className="full" />
      <g className="poster-display" fontSize="19" textAnchor="middle">
        {RESULTS.map((result, index) => (
          <Label key={result.en} className="result" x={SCREENS[index] + WIDTH / 2} y="342" fill={index === 0 ? PRESS.red : PRESS.ink}>
            {pick(result, locale)}
          </Label>
        ))}
      </g>
      <g opacity="0" className="pointer">
        <path d="M0 0L30 12.5L17.5 16L25 28.5L18.5 32L11.5 19.5L3 28Z" fill={PRESS.ink} stroke={PRESS.paper} strokeWidth="3" strokeLinejoin="round" />
      </g>
    </AbstractStage>
  );
}
