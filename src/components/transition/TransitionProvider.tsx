'use client';

import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { usePathname as useRawPathname } from 'next/navigation';
import { useLocale } from 'next-intl';
import { getPathname, useRouter } from '@/i18n/navigation';
import { gsap, prefersReducedMotion, ScrollTrigger } from '@/lib/gsap';
import { REVEAL_EVENT, UNCOVERED_EVENT, onPageSettled } from '@/lib/reveal';
import { pageShape } from '@/lib/pageShape';
import { bestTurn, canGrow, circleOutline, floodOutline, mixOutlines, outlinePoints, scaleOutline, tearOutline, turnOutline } from '@/lib/shapes';
import { hashSeed, ransomGlyphs, rippedHalves } from '@/lib/collage';
import { sendAhead } from '../readymade/ahead';
import { ARRIVE_EVENT } from '../readymade/show';

interface NavigateOptions {
  label?: string;
  locale?: string;
}

interface TransitionApi {
  navigate: (href: string, options?: NavigateOptions) => void;
}

const TransitionContext = createContext<TransitionApi>({ navigate: () => {} });

// The page change, for components that navigate from code instead of through a `TransitionLink`.
export const usePageTransition = () => useContext(TransitionContext);

// If the cover animation stalls (e.g. a throttled background tab), navigate anyway after this long.
const COVER_FAILSAFE_MS = 900;
// If the new route has not rendered by then, uncover anyway so the page is never stuck behind the cover.
const REVEAL_FAILSAFE_MS = 1500;
// The other language is a new document, which takes longer. If this one is still here by then, the visitor has stopped the browser.
const LANGUAGE_FAILSAFE_MS = 7000;
// How long the entrance of a 3D piece has the graphics card to itself, and how long it is waited for at most.
const SHOW_MS = 3500;
const NO_SHOW_MS = 9000;
// Where the wall rips, from the top edge to the bottom one, in per cent of the width.
const RIP_LINE: [number, number] = [57, 44];
const SHEET_HALVES = rippedHalves(1919, RIP_LINE);
const CORE_HALVES = rippedHalves(1919, RIP_LINE, { lean: 9 });

// The layers of the cover, by what they are for.
function layersOf(cover: HTMLElement) {
  const layer = (name: string) => cover.querySelector<HTMLElement>(`:scope > .${name}`)!;
  return {
    lead: layer('cover-lead'),
    core: layer('cover-core'),
    sheet: layer('cover-sheet'),
    halves: [...cover.querySelectorAll<HTMLElement>(':scope > .cover-half')],
    label: cover.querySelector<HTMLElement>('[data-cover-label]')!,
  };
}

// Pastes a name up from cut-out letters. Short names fill the window and long ones are set smaller. No word may be wider than the
// window, so the longest sets the limit; a Chinese character is about half as wide again as a letter.
function pasteName(label: HTMLElement, text: string): HTMLElement[] {
  const chinese = /[\u3400-\u9fff]/.test(text);
  const measure = chinese ? text.length * 2 : text.length;
  const words: HTMLSpanElement[] = [];
  gsap.killTweensOf(label.querySelectorAll('*'));
  label.dataset.length = measure <= 12 ? 'short' : measure <= 24 ? 'medium' : 'long';
  label.style.setProperty('--letters', String(Math.max(...text.split(' ').map((word) => word.length)) * (chinese ? 1.5 : 1)));
  ransomGlyphs(text, hashSeed(text)).forEach((glyph) => {
    if (glyph.space || !words.length) {
      const word = document.createElement('span');
      word.className = 'ransom-word';
      words.push(word);
    }
    if (glyph.space) return;
    const letter = document.createElement('span');
    letter.dataset.glyphs = glyph.char;
    letter.className = `ransom-l ransom-${glyph.paper} ransom-f-${glyph.font}`;
    letter.dataset.turn = String(glyph.rotate);
    letter.dataset.lift = String(glyph.lift);
    words[words.length - 1].append(letter);
  });
  label.replaceChildren(...words);
  return [...label.querySelectorAll<HTMLElement>('.ransom-l')];
}

// Throws the letters of a name onto the wall, each flying in at its own angle.
function throwLetters(letters: HTMLElement[]) {
  const { random } = gsap.utils;
  gsap.fromTo(
    letters,
    { opacity: 0, transformPerspective: 1100, x: () => random(-120, 120), y: () => random(-160, 160), rotation: () => random(-70, 70), scale: 1.9 },
    {
      opacity: 1,
      x: 0,
      y: (_index, letter: HTMLElement) => Number(letter.dataset.lift),
      rotation: (_index, letter: HTMLElement) => Number(letter.dataset.turn),
      scale: 1,
      duration: 0.42,
      ease: 'back.out(2)',
      stagger: { each: 0.025, from: 'random' },
    },
  );
}

/// The page change is a wall of old posters. The page's own shape (a wedge, a square, a circle, a line) grows across the window as a
/// red band, and the wall opens hard behind it in the same shape. The destination's name is pasted on in cut-out letters, and the
/// route changes underneath. Then the wall is ripped in two from top to bottom and the halves are pulled down, each taking the
/// letters that were stuck to it, which releases the entrance animations (`fx:reveal`). If the shape cannot be seen, the wall
/// spreads from the point that was clicked. The red only leads: it never fills the window. Reduced motion navigates instantly.
///
/// The cover's tweens deliberately live outside any GSAP context: their callbacks start other components' entrance animations, and
/// running those inside a context would link the contexts together (GSAP runs tween callbacks inside the context that created the
/// tween). They are killed on unmount instead.
///
/// A language switch re-renders the whole document (<html lang>, fonts, messages), so after the cover has swept in it does a full
/// page load of the translated URL rather than a client-side remount.
export default function TransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const locale = useLocale();
  const rawPathname = useRawPathname();
  const coverRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef(false);
  // The address that the scroll positions were last measured for.
  const measuredRef = useRef(rawPathname);
  // covering: the wall opening · waiting: route changing under the cover · revealing: the wall being ripped away
  const phaseRef = useRef<'idle' | 'covering' | 'waiting' | 'revealing'>('idle');
  const targetRef = useRef<{ href: string; options: NavigateOptions }>({ href: '/', options: {} });
  const timersRef = useRef<number[]>([]);
  // Where the pointer last went down, in window coordinates; the centre of the window for the keyboard.
  const pointRef = useRef<{ x: number; y: number } | null>(null);

  const later = (run: () => void, delay: number) => {
    timersRef.current.push(window.setTimeout(run, delay));
  };
  const clearTimers = () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  };
  const setCover = (state: 'on' | 'leaving' | 'off') => {
    document.documentElement.dataset.cover = state;
  };

  // Rips the wall in two and lets the new page begin.
  const reveal = useCallback(() => {
    const cover = coverRef.current;
    if (!cover || !pendingRef.current) return;
    pendingRef.current = false;
    phaseRef.current = 'revealing';
    clearTimers();
    const { lead, core, sheet, halves, label } = layersOf(cover);
    const width = cover.clientWidth;
    const { random } = gsap.utils;
    setCover('leaving');
    const ripping = gsap.timeline({
      paused: true,
      onComplete: () => {
        gsap.set(cover, { autoAlpha: 0 });
        gsap.set(halves, { autoAlpha: 0, x: 0, rotation: 0 });
        phaseRef.current = 'idle';
        setCover('off');
        window.setTimeout(() => window.dispatchEvent(new Event(UNCOVERED_EVENT)), 0);
      },
    });
    // Dispatched from a fresh task, so listeners never run inside a GSAP callback. The new page sets its entrances up in that task,
    // which holds the window up for a moment, so the rip starts after it instead of losing its beginning.
    window.setTimeout(() => {
      window.dispatchEvent(new Event(REVEAL_EVENT));
      requestAnimationFrame(() => requestAnimationFrame(() => ripping.play()));
    }, 0);
    // The halves are normally in place already; this is for a cover that never got that far.
    ripping.set(halves, { autoAlpha: 1 }, 0);
    ripping.set([lead, core, sheet], { autoAlpha: 0 }, 0);
    halves.forEach((half, side) => {
      const way = side === 0 ? -1 : 1;
      // It gives a little, then tears: the hands pull from the top, so the lower corners leave last.
      ripping.to(half, { x: way * width * 0.022, rotation: way * 0.9, duration: 0.13, ease: 'power2.out' }, 0);
      ripping.to(half, { x: way * width * 0.8, rotation: way * 11, duration: 0.52, ease: 'power3.in' }, 0.13);
    });
    // Every letter goes with the half it was pasted on, and comes loose on the way.
    label.querySelectorAll<HTMLElement>('.ransom-l').forEach((letter) => {
      const box = letter.getBoundingClientRect();
      const share = (box.top + box.height / 2) / cover.clientHeight;
      const rip = (RIP_LINE[0] + (RIP_LINE[1] - RIP_LINE[0]) * share) / 100;
      const way = box.left + box.width / 2 < rip * width ? -1 : 1;
      ripping.to(letter, { x: `+=${way * width * 0.022}`, duration: 0.13, ease: 'power2.out' }, 0);
      ripping.to(letter, { x: `+=${way * width * random(0.7, 1.05)}`, y: `+=${random(-120, 200)}`, rotation: `+=${way * random(10, 90)}`, duration: 0.52, ease: 'power3.in' }, 0.13);
    });
  }, []);

  // Covers the page, changes the route and leaves the rest to `reveal`.
  const navigate = useCallback(
    (href: string, options: NavigateOptions = {}) => {
      targetRef.current = { href, options };
      sendAhead(href);
      const go = () => {
        const target = targetRef.current;
        if (target.options.locale && target.options.locale !== locale) {
          window.location.assign(getPathname({ href: target.href, locale: target.options.locale }));
          // The visitor may stop the browser, or go back instead. Then this page stays, and it must not stay covered.
          pendingRef.current = true;
          later(reveal, LANGUAGE_FAILSAFE_MS);
          return;
        }
        pendingRef.current = true;
        router.push(target.href);
        later(reveal, REVEAL_FAILSAFE_MS);
      };
      const cover = coverRef.current;
      const paste = (text?: string) => {
        if (cover && text) throwLetters(pasteName(layersOf(cover).label, text));
      };

      // Still opening: the latest click wins, so the cover gets a new destination and a new name.
      if (phaseRef.current === 'covering') {
        paste(options.label);
        return;
      }
      if (phaseRef.current !== 'idle' || prefersReducedMotion() || !cover || document.visibilityState === 'hidden') {
        go();
        return;
      }

      phaseRef.current = 'covering';
      const { lead, core, sheet, halves, label } = layersOf(cover);
      let gone = false;
      const proceed = () => {
        if (gone) return;
        gone = true;
        phaseRef.current = 'waiting';
        // The wall is swapped for its two halves, which look exactly like it until they move. Doing it now, while nothing moves,
        // leaves the rip with nothing to prepare.
        gsap.set(halves, { autoAlpha: 1, x: 0, rotation: 0, force3D: true });
        go();
      };
      const width = cover.clientWidth;
      const height = cover.clientHeight;
      const shape = pageShape.drawn;
      const { x, y } = pointRef.current ?? { x: width / 2, y: height / 2 };
      const start = shape && canGrow(shape, width, height) ? shape : circleOutline(x, y, 3);
      const flood = floodOutline(width, height);
      const goal = turnOutline(flood, bestTurn(start, flood));
      const growth = { amount: 0 };
      const depth = Math.min(8, Math.max(4, Math.min(width, height) * 0.0085));
      const cut = () => {
        // The red band leads by a third of the way. The wall is hard behind it, in the same shape at that moment.
        const front = mixOutlines(start, goal, Math.min(1, growth.amount * 1.24));
        const opened = Math.max(0, growth.amount * 1.2 - 0.2);
        lead.style.clipPath = `polygon(${outlinePoints(tearOutline(front, { seed: 5, depth }), 'px')})`;
        if (opened === 0) return;
        const behind = scaleOutline(mixOutlines(start, goal, opened), Math.min(1, opened * 1.3));
        core.style.clipPath = `polygon(${outlinePoints(tearOutline(behind, { seed: 11, depth: depth * 1.15, lean: depth }), 'px')})`;
        sheet.style.clipPath = `polygon(${outlinePoints(tearOutline(behind, { seed: 29, depth }), 'px')})`;
        core.style.visibility = 'inherit';
        sheet.style.visibility = 'inherit';
      };
      label.replaceChildren();
      cover.dataset.ready = '';
      gsap.set([core, sheet, halves], { autoAlpha: 0 });
      gsap.set([core, sheet], { opacity: 1 });
      gsap.set([lead, cover], { autoAlpha: 1 });
      cut();
      setCover('on');
      gsap
        .timeline({ onComplete: proceed })
        .to(growth, { amount: 1, duration: 0.6, ease: 'power3.inOut', onUpdate: cut }, 0)
        .add(() => paste(targetRef.current.options.label), 0.26)
        // A moment to read the name before the route changes.
        .to({}, { duration: 0.12 });
      later(proceed, COVER_FAILSAFE_MS);
    },
    [locale, router, reveal],
  );

  // The first time a browser draws the cover it has to fetch and prepare the wall's picture and the letters' faces, which would show
  // as a pause in the first page change of a visit. So once the settled page is idle they are fetched and drawn once in advance,
  // too faint to see. Until then the cover asks for nothing, so that it never competes with the page itself, nor with a 3D piece that is on
  // its way or making its entrance.
  useEffect(() => {
    const cover = coverRef.current;
    if (!cover || prefersReducedMotion()) return;
    const idle = window as Window & { requestIdleCallback?: (run: () => void, options?: { timeout: number }) => number };
    const rehearse = () => {
      if (phaseRef.current !== 'idle') return;
      const { lead, sheet, halves, label } = layersOf(cover);
      cover.dataset.ready = '';
      const address = getComputedStyle(sheet).backgroundImage.match(/url\("(.+?)"\)/)?.[1];
      const picture = new Image();
      const show = () => {
        if (phaseRef.current !== 'idle') return;
        pasteName(label, 'DADA 1919');
        lead.style.clipPath = `polygon(${outlinePoints(tearOutline(circleOutline(200, 200, 160), { seed: 5, depth: 6 }), 'px')})`;
        gsap.set([lead, halves], { autoAlpha: 1 });
        gsap.set(cover, { visibility: 'visible', opacity: 0.002 });
        window.setTimeout(() => {
          if (phaseRef.current !== 'idle') return;
          label.replaceChildren();
          gsap.set([cover, lead, halves], { autoAlpha: 0 });
        }, 160);
      };
      if (address) picture.src = address;
      picture.decode().then(show, () => {});
    };
    let planned = false;
    const plan = () => {
      if (planned) return;
      planned = true;
      if (idle.requestIdleCallback) idle.requestIdleCallback(rehearse, { timeout: 4000 });
      else later(rehearse, 2500);
    };
    const onArrive = () => later(plan, SHOW_MS);
    const offSettled = onPageSettled(() => {
      if (!document.querySelector('.readymade, .lead-type')) {
        plan();
        return;
      }
      window.addEventListener(ARRIVE_EVENT, onArrive, { once: true });
      later(plan, NO_SHOW_MS);
    });
    return () => {
      offSettled();
      window.removeEventListener(ARRIVE_EVENT, onArrive);
    };
  }, []);

  // The route rendered: measure the page, then rip the wall away once it has painted. The header, the reading rule and the closing name
  // outlive every page change, and would otherwise go on by the length of the page before. Back and forward come this way as well,
  // without a wall. A frame of its own keeps the measuring out of every GSAP context.
  useEffect(() => {
    if (measuredRef.current === rawPathname) return;
    measuredRef.current = rawPathname;
    let second = 0;
    const first = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      second = requestAnimationFrame(reveal);
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [rawPathname, reveal]);

  useEffect(() => {
    // Tells the gate in <head> that the page's scripts have come.
    document.documentElement.dataset.alive = '';
    // The opening sequence holds the cover on a fresh visit and lifts it itself.
    if (document.documentElement.dataset.opening !== 'on') setCover('off');
    const cover = coverRef.current;
    // Coming back from the bfcache after a language switch: make sure the old cover is gone.
    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted || !cover) return;
      clearTimers();
      pendingRef.current = false;
      gsap.set(cover, { autoAlpha: 0 });
      delete document.documentElement.dataset.opening;
      setCover('off');
      phaseRef.current = 'idle';
    };
    window.addEventListener('pageshow', onShow);
    const onPoint = (event: PointerEvent) => {
      pointRef.current = { x: event.clientX, y: event.clientY };
    };
    const onKey = () => {
      pointRef.current = null;
    };
    window.addEventListener('pointerdown', onPoint, { capture: true, passive: true });
    window.addEventListener('keydown', onKey, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPoint, { capture: true });
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('pageshow', onShow);
      clearTimers();
      if (cover) gsap.killTweensOf(cover.querySelectorAll('*'));
    };
  }, []);

  return (
    <TransitionContext.Provider value={{ navigate }}>
      {children}
      <div ref={coverRef} className="page-cover no-print" aria-hidden="true">
        <div className="cover-lead">
          <div className="bg-crease" />
        </div>
        <div className="cover-core" />
        <div className="cover-sheet" />
        {SHEET_HALVES.map((outline, half) => (
          <div key={outline.length + half} className="cover-half">
            <div className="cover-core" style={{ clipPath: CORE_HALVES[half] }} />
            <div className="cover-sheet" style={{ clipPath: outline }} />
          </div>
        ))}
        <div className="cover-content">
          <span data-cover-label className="cover-label ransom-letters" />
        </div>
      </div>
    </TransitionContext.Provider>
  );
}
