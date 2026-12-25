'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from '@/i18n/navigation';
import { gsap, prefersReducedMotion, ScrollTrigger } from '@/lib/gsap';
import { pageShape } from '@/lib/pageShape';
import { onPageReveal } from '@/lib/reveal';
import {
  POSES,
  bestTurn,
  entranceOutline,
  fillsWindow,
  mixOutlines,
  outlinePoints,
  scaleOutline,
  tearOutline,
  turnOutline,
  type Box,
  type Outline,
  type PoseName,
} from '@/lib/shapes';

/// How the shape finds its place. A page says which shape it owns with `data-shape="square"` on a section, and may mark
/// the object the shape stands behind with `data-shape-anchor` and the words it must keep off with `data-shape-clear`. The
/// sections are the shape's cues, in reading order: it holds the first one's pose and moves to the next as that section scrolls
/// in. On navigation the page changes under the cover, and once the cover is ripped away the last page's shape melts into the
/// new one's.

// A section that owns the shape for a while, measured in page coordinates.
interface Cue {
  pose: PoseName;
  top: number;
  height: number;
  box: Box;
  // The words that the shape must not run behind, marked with `data-shape-clear`.
  clear?: Box;
  // Where the scroll stands when the pose is at rest.
  rest: number;
  // Which point of the outline is paired with the first point of the shape before it.
  turn: number;
}

// How quickly the shape catches up with the scroll; higher is stiffer.
const FOLLOW = 7;

// A gentle start and stop for changes driven by the scroll.
const smooth = (amount: number) => amount * amount * (3 - 2 * amount);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

// Whether an outline is still a single point, waiting outside the window.
const isPoint = (outline: Outline) => outline[0] === outline[2] && outline[1] === outline[3];

// Where an element will come to rest: its place on screen without the distance it still has to travel in its entrance.
function restingPlace(element: HTMLElement): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  const place = { x: left, y: top, width, height };
  for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
    const { transform } = getComputedStyle(node);
    if (transform === 'none') continue;
    const { e: across, f: down } = new DOMMatrixReadOnly(transform);
    place.x -= across;
    place.y -= down;
  }
  return place;
}

// Measures the cues of the page on screen. A pinned scene is measured from its pin, so the scroll it happens to be at when
// the page is resized does not matter.
function readCues(height: number): Cue[] {
  const scroll = window.scrollY;
  return [...document.querySelectorAll<HTMLElement>('main [data-shape]')].map((element, index) => {
    const bounds = element.getBoundingClientRect();
    const anchor = element.querySelector<HTMLElement>('[data-shape-anchor]');
    const pin = element.querySelector<HTMLElement>('[data-shape-pin]');
    const words = element.querySelector<HTMLElement>('[data-shape-clear]');
    const place = restingPlace(anchor ?? element);
    const clear = words ? restingPlace(words) : undefined;
    const top = bounds.top + scroll;
    const offset = pin ? place.y - pin.getBoundingClientRect().top + (parseFloat(getComputedStyle(pin).top) || 0) : place.y + scroll;
    const rest = index === 0 ? 0 : top - height * 0.2;
    return {
      pose: element.dataset.shape as PoseName,
      top,
      height: bounds.height,
      rest,
      turn: 0,
      box: { ...place, y: pin ? offset : offset - rest },
      clear: clear && { ...clear, y: clear.y - place.y + (pin ? offset : offset - rest) },
    };
  });
}

// The page's one shape, torn from red paper: the ink, the white core of the paper showing along the rip, and a halftone
// plate slipping out of register behind them. On the CV a wall of old papers opens in its wake, so the red passes and calm
// paper stays. It is drawn only when something has moved: a page at rest costs nothing. Under reduced motion the first pose is
// simply printed on the page and scrolls away with it, and the wall stays shut.
export default function PageShape() {
  const svgRef = useRef<SVGSVGElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const engine = useRef<{ leave: () => void; arrive: () => void } | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const svg = svgRef.current;
    const stage = svg?.parentElement;
    const ink = svg?.querySelector('[data-ink]');
    const core = svg?.querySelector('[data-core]');
    const plate = svg?.querySelector('[data-plate]');
    const rim = svg?.querySelector('[data-rim]');
    const wall = wallRef.current;
    if (!svg || !stage || !ink || !core || !plate || !rim || !wall) return;

    const reduced = prefersReducedMotion();
    const change = { amount: 1 };
    let width = 0;
    let height = 0;
    let cues: Cue[] = [];
    let drawn: Outline | null = null;
    let departed: Outline | null = null;
    let wake: Outline | null = null;
    let held = true;
    let dirty = true;
    let scroll = window.scrollY;
    let measuring = 0;

    // The outline of one cue at this moment of the scroll, paired with the shape before it.
    const outlineOf = (cue: Cue, first: boolean): Outline => {
      const { drift, outline, wake: wakeOf } = POSES[cue.pose];
      const travelled = (window.scrollY - cue.rest) * (reduced ? 1 : drift);
      const progress = reduced ? 0 : clamp01((scroll - (first ? 0 : cue.top)) / Math.max(1, cue.height - height));
      const place = {
        width,
        height,
        box: { ...cue.box, y: cue.box.y - travelled },
        clear: cue.clear && { ...cue.clear, y: cue.clear.y - travelled },
        floor: reduced ? cue.top + cue.height - window.scrollY : undefined,
      };
      if (wakeOf && !reduced) wake = wakeOf(place, progress);
      return turnOutline(outline(place, progress), cue.turn);
    };

    // Where the scroll puts the shape: the first pose, then each later one mixed in as its section arrives.
    const target = (): Outline | null => {
      wake = null;
      if (!cues.length) return null;
      let outline = outlineOf(cues[0], true);
      let pose = cues[0].pose;
      if (!reduced) {
        for (const cue of cues.slice(1)) {
          const amount = smooth(clamp01((scroll - (cue.top - height * 0.95)) / (height * 0.75)));
          if (amount > 0) outline = mixOutlines(outline, outlineOf(cue, false), amount);
          if (amount > 0.5) pose = cue.pose;
        }
      }
      stage.dataset.pose = pose;
      return outline;
    };

    // Opens the paper wall along the rip. Once the rip has passed every edge the clip is dropped, so a page being read is
    // scrolled over a plain picture.
    const openWall = (depth: number) => {
      const shut = !wake || isPoint(wake);
      const open = !shut && fillsWindow(wake as Outline, width, height);
      wall.style.visibility = shut ? 'hidden' : 'visible';
      wall.style.clipPath = shut || open ? 'none' : `polygon(${outlinePoints(tearOutline(wake as Outline, { seed: 29, depth }), 'px')})`;
      rim.setAttribute('points', shut || open ? '' : outlinePoints(tearOutline(wake as Outline, { seed: 31, depth, lean: depth * 0.9 })));
    };

    // Prints one frame, if anything has changed since the last.
    const draw = () => {
      if (held) return;
      const live = target();
      const goal = live ?? (departed ? scaleOutline(departed, 0) : null);
      if (!goal) return;
      drawn = departed && change.amount < 1 ? mixOutlines(departed, goal, change.amount) : goal;
      pageShape.drawn = drawn;
      const depth = Math.min(8, Math.max(4, Math.min(width, height) * 0.0085));
      const edge = tearOutline(drawn, { seed: 5, depth });
      const points = outlinePoints(edge);
      ink.setAttribute('points', points);
      plate.setAttribute('points', points);
      core.setAttribute('points', outlinePoints(tearOutline(drawn, { seed: 11, depth: depth * 1.15, lean: depth * 0.7 })));
      openWall(depth);
      // The 404's hole also cuts the window through which the stars are seen.
      if (stage.dataset.pose === 'hole') stage.style.setProperty('--hole', `polygon(${outlinePoints(edge, 'px')})`);
    };

    const tick = (_time: number, elapsed: number) => {
      const goal = window.scrollY;
      const settled = Math.abs(goal - scroll) < 0.4;
      if (settled && scroll === goal && !dirty) return;
      scroll = settled || reduced ? goal : scroll + (goal - scroll) * (1 - Math.exp((-Math.min(elapsed, 60) / 1000) * FOLLOW));
      dirty = false;
      draw();
    };

    // Measures the window and the page's cues again, and pairs each outline with the one before it.
    const measure = () => {
      width = stage.clientWidth;
      height = stage.clientHeight;
      cues = readCues(height);
      let before = change.amount < 1 && departed ? departed : null;
      cues.forEach((cue, index) => {
        const { outline } = POSES[cue.pose];
        const box = { width, height, box: cue.box, clear: cue.clear };
        cue.turn = before ? bestTurn(before, outline(box, 0)) : 0;
        before = turnOutline(outline(box, index === 0 ? 1 : 0), cue.turn);
      });
      dirty = true;
    };

    // Layout settles in several steps (fonts, images, pinned tracks); one measurement per frame is enough.
    const measureSoon = () => {
      cancelAnimationFrame(measuring);
      measuring = requestAnimationFrame(() => !held && measure());
    };

    // Changing from one shape to another, or coming in from the wings.
    let melt: gsap.core.Tween | null = null;
    const startMelt = () => {
      melt?.kill();
      melt = gsap.fromTo(change, { amount: 0 }, { amount: 1, duration: 1.25, ease: 'expo.inOut', onUpdate: () => void (dirty = true) });
    };

    engine.current = {
      // The page is about to change: keep the shape as it stands until the cover lifts.
      leave: () => {
        held = true;
      },
      arrive: () => {
        held = false;
        width = stage.clientWidth;
        height = stage.clientHeight;
        const cue = readCues(height)[0];
        departed = drawn ?? (cue ? entranceOutline(cue.pose, { width, height, box: cue.box }) : null);
        scroll = window.scrollY;
        change.amount = reduced || !departed ? 1 : 0;
        measure();
        if (change.amount < 1) startMelt();
      },
    };

    const resized = new ResizeObserver(measureSoon);
    const main = document.getElementById('main');
    resized.observe(stage);
    if (main) resized.observe(main);
    ScrollTrigger.addEventListener('refresh', measureSoon);
    gsap.ticker.add(tick);

    return () => {
      engine.current = null;
      melt?.kill();
      cancelAnimationFrame(measuring);
      resized.disconnect();
      ScrollTrigger.removeEventListener('refresh', measureSoon);
      gsap.ticker.remove(tick);
    };
  }, []);

  useEffect(() => {
    engine.current?.leave();
    return onPageReveal(() => engine.current?.arrive());
  }, [pathname]);

  return (
    <>
      <svg ref={svgRef} className="page-shape" aria-hidden="true">
        <defs>
          <pattern id="shape-dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <circle cx="4.5" cy="4.5" r="2.7" />
          </pattern>
        </defs>
        <polygon data-plate="" className="page-shape-plate" fill="url(#shape-dots)" />
        <polygon data-core="" className="page-shape-core" />
        <polygon data-ink="" className="page-shape-ink" />
        <polygon data-rim="" className="page-shape-core" />
      </svg>
      <div ref={wallRef} className="bg-wall" />
    </>
  );
}
