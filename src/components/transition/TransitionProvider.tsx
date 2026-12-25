'use client';

import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { usePathname as useRawPathname } from 'next/navigation';
import { useLocale } from 'next-intl';
import { getPathname, useRouter } from '@/i18n/navigation';
import { gsap, prefersReducedMotion } from '@/lib/gsap';
import { REVEAL_EVENT, onPageSettled } from '@/lib/reveal';
import { pageShape } from '@/lib/pageShape';
import { bestTurn, canGrow, circleOutline, floodOutline, mixOutlines, outlinePoints, turnOutline } from '@/lib/shapes';
import { hashSeed, ransomGlyphs } from '@/lib/collage';

interface NavigateOptions {
  label?: string;
  locale?: string;
}

interface TransitionApi {
  navigate: (href: string, options?: NavigateOptions) => void;
}

const TransitionContext = createContext<TransitionApi>({ navigate: () => {} });

export const usePageTransition = () => useContext(TransitionContext);

/** If the cover animation stalls (e.g. a throttled background tab), navigate anyway after this long. */
const COVER_FAILSAFE_MS = 900;
/** If the new route has not rendered by then, uncover anyway so the page is never stuck behind the cover. */
const REVEAL_FAILSAFE_MS = 1500;
/** How long the new page takes to come up out of the red. */
const LIFT_SECONDS = 0.36;

/**
 * The page transition is the page's own shape. Whatever stands behind the page (a wedge, a square, a circle, a line) grows
 * over it until the window is solid red, the destination's name is pasted up from cut-out letters, and the route changes
 * underneath; then the letters are thrown clear and the red shrinks into the shape of the new page (`PageShape`), releasing
 * the entrance animations (`fx:reveal`) as it goes. If the shape cannot be seen, the red spreads from the point that was
 * clicked. Reduced motion navigates instantly.
 *
 * The cover's tweens deliberately live outside any GSAP context: their callbacks start other components'
 * entrance animations, and running those inside a context would link the contexts together (GSAP runs
 * tween callbacks inside the context that created the tween). They are killed on unmount instead.
 *
 * A language switch re-renders the whole document (<html lang>, fonts, messages), so after the cover has
 * swept in it does a full page load of the translated URL rather than a client-side remount.
 */
export default function TransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const locale = useLocale();
  const rawPathname = useRawPathname();
  const coverRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef(false);
  /** covering: the shape growing · waiting: route changing under the cover · revealing: the new page coming up */
  const phaseRef = useRef<'idle' | 'covering' | 'waiting' | 'revealing'>('idle');
  const targetRef = useRef<{ href: string; options: NavigateOptions }>({ href: '/', options: {} });
  const timersRef = useRef<number[]>([]);
  /** Where the pointer last went down, in window coordinates; the centre of the window for the keyboard. */
  const pointRef = useRef<{ x: number; y: number } | null>(null);

  const later = (fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(fn, ms));
  };
  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };
  const setCovered = (on: boolean) => {
    document.documentElement.dataset.cover = on ? 'on' : 'off';
  };

  const reveal = useCallback(() => {
    const cover = coverRef.current;
    if (!cover || !pendingRef.current) return;
    pendingRef.current = false;
    phaseRef.current = 'revealing';
    clearTimers();
    const q = gsap.utils.selector(cover);
    const page = document.querySelectorAll('#main, .site-header, .site-footer');
    // Behind the cover the shape is asked to start from a full window as well, so the cover can go without being missed.
    pageShape.flooded = true;
    gsap.set(page, { opacity: 0 });
    setCovered(false);
    // Dispatched from a fresh task, so listeners never run inside a GSAP callback.
    window.setTimeout(() => window.dispatchEvent(new Event(REVEAL_EVENT)), 0);
    gsap
      .timeline({
        onComplete: () => {
          gsap.set(cover, { autoAlpha: 0 });
          phaseRef.current = 'idle';
        },
      })
      // The dots go first: behind the cover the page's own plate is already in place.
      .set(q('.cover-plate'), { opacity: 0 }, 0)
      .to(q('.cover-sheet'), { opacity: 0, duration: 0.16, ease: 'none' }, 0.06)
      .to(page, { opacity: 1, duration: LIFT_SECONDS, ease: 'power1.inOut', clearProps: 'opacity' }, 0.3)
      .to(
        q('.ransom-l'),
        {
          x: () => gsap.utils.random(-0.5, 0.5) * window.innerWidth,
          y: () => gsap.utils.random([-1, 1]) * window.innerHeight * 0.8,
          z: () => gsap.utils.random(100, 500),
          rotationX: () => gsap.utils.random(-160, 160),
          rotationY: () => gsap.utils.random(-140, 140),
          duration: 0.62,
          ease: 'power2.in',
          stagger: { each: 0.012, from: 'random' },
        },
        0,
      );
  }, []);

  const navigate = useCallback(
    (href: string, options: NavigateOptions = {}) => {
      targetRef.current = { href, options };
      const go = () => {
        const target = targetRef.current;
        if (target.options.locale && target.options.locale !== locale) {
          window.location.assign(getPathname({ href: target.href, locale: target.options.locale }));
          return;
        }
        pendingRef.current = true;
        router.push(target.href);
        later(reveal, REVEAL_FAILSAFE_MS);
      };
      const cover = coverRef.current;
      const label = cover?.querySelector<HTMLElement>('[data-cover-label]');
      // The destination is pasted up from cut-out letters, each flying in at its own angle.
      const paste = (text?: string) => {
        if (!label || !text) return;
        gsap.killTweensOf(label.querySelectorAll('*'));
        // Short names fill the window and long ones are set smaller. No word may be wider than the window, so the longest
        // sets the limit; a Chinese character is about half as wide again as a letter.
        const chinese = /[\u3400-\u9fff]/.test(text);
        const measure = chinese ? text.length * 2 : text.length;
        label.dataset.length = measure <= 12 ? 'short' : measure <= 24 ? 'medium' : 'long';
        label.style.setProperty('--letters', String(Math.max(...text.split(' ').map((word) => word.length)) * (chinese ? 1.5 : 1)));
        const words: HTMLSpanElement[] = [];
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
          letter.dataset.r = String(glyph.rotate);
          letter.dataset.y = String(glyph.lift);
          words[words.length - 1].append(letter);
        });
        label.replaceChildren(...words);
        gsap.fromTo(
          label.querySelectorAll<HTMLElement>('.ransom-l'),
          {
            opacity: 0,
            transformPerspective: 1100,
            x: () => gsap.utils.random(-120, 120),
            y: () => gsap.utils.random(-160, 160),
            rotation: () => gsap.utils.random(-70, 70),
            scale: 1.9,
          },
          {
            opacity: 1,
            x: 0,
            y: (_i, el: HTMLElement) => Number(el.dataset.y),
            rotation: (_i, el: HTMLElement) => Number(el.dataset.r),
            scale: 1,
            duration: 0.42,
            ease: 'back.out(2)',
            stagger: { each: 0.025, from: 'random' },
          },
        );
      };

      // Still sweeping in: the latest click wins — retarget and relabel the cover.
      if (phaseRef.current === 'covering') {
        paste(options.label);
        return;
      }
      if (phaseRef.current !== 'idle' || prefersReducedMotion() || !cover || document.visibilityState === 'hidden') {
        go();
        return;
      }

      phaseRef.current = 'covering';
      let gone = false;
      const proceed = () => {
        if (gone) return;
        gone = true;
        phaseRef.current = 'waiting';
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
      const sheets = cover.querySelectorAll<HTMLElement>('.cover-sheet, .cover-plate');
      const cut = () => {
        const outline = `polygon(${outlinePoints(mixOutlines(start, goal, growth.amount), 'px')})`;
        sheets.forEach((sheet) => {
          sheet.style.clipPath = outline;
        });
      };
      cut();
      label?.replaceChildren();
      gsap.set(sheets, { opacity: 1 });
      gsap.set(cover, { autoAlpha: 1 });
      setCovered(true);
      gsap
        .timeline({ onComplete: proceed })
        .to(growth, { amount: 1, duration: 0.55, ease: 'power3.inOut', onUpdate: cut }, 0)
        .add(() => paste(targetRef.current.options.label), 0.2)
        // A moment to read the name before the route changes.
        .to({}, { duration: 0.12 });
      later(proceed, COVER_FAILSAFE_MS);
    },
    [locale, router, reveal],
  );

  // The first time a browser draws the cover it has to prepare the paper's texture, which shows as a pause in the first page
  // change of a visit. So it is drawn once in advance, too faint to see, as soon as the settled page is idle.
  useEffect(() => {
    const cover = coverRef.current;
    if (!cover || prefersReducedMotion()) return;
    const idle = window as Window & { requestIdleCallback?: (run: () => void, options?: { timeout: number }) => number };
    const rehearse = () => {
      if (phaseRef.current !== 'idle') return;
      gsap.set(cover, { visibility: 'visible', opacity: 0.002 });
      window.setTimeout(() => {
        if (phaseRef.current === 'idle') gsap.set(cover, { autoAlpha: 0 });
      }, 120);
    };
    return onPageSettled(() => {
      if (idle.requestIdleCallback) idle.requestIdleCallback(rehearse, { timeout: 4000 });
      else later(rehearse, 2500);
    });
  }, []);

  // The route rendered: sweep the cover away once the new page has painted.
  useEffect(() => {
    if (!pendingRef.current) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(reveal);
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [rawPathname, reveal]);

  useEffect(() => {
    // The opening sequence holds the cover on a fresh visit and lifts it itself.
    if (document.documentElement.dataset.opening !== 'on') setCovered(false);
    const cover = coverRef.current;
    // Coming back from the bfcache after a language switch: make sure the old cover is gone.
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted || !cover) return;
      gsap.set(cover, { autoAlpha: 0 });
      delete document.documentElement.dataset.opening;
      setCovered(false);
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
        <div className="cover-plate" />
        <div className="cover-sheet">
          {/* The same folds and light as the sheet behind the page, so the two reds cannot be told apart. */}
          <div className="bg-crease" />
          <div className="bg-lamp" />
          <div className="bg-vignette" />
        </div>
        <div className="cover-content">
          <span data-cover-label className="cover-label ransom-letters" />
        </div>
      </div>
    </TransitionContext.Provider>
  );
}
