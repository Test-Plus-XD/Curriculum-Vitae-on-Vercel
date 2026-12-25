'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, type ElementType, type PointerEvent } from 'react';
import { useLocale } from 'next-intl';
import { gsap, prefersReducedMotion } from '@/lib/gsap';
import { onPageReveal } from '@/lib/reveal';
import { createGlitchCycler, glitchFrame, GLITCH_GLYPH_HOLD_MS } from '@/lib/text-fx';

export interface GlitchTextProps {
  text: string;
  as?: ElementType;
  className?: string;
  // Milliseconds per resolved character: by default 1 in Chinese and 10 in English, and never below 4.
  speed?: number;
  // Milliseconds each noise glyph holds before it changes; GLITCH_GLYPH_HOLD_MS in lib/text-fx.ts unless given.
  glyphHold?: number;
  glitchOnHover?: boolean;
  glitchOnMount?: boolean;
  glitchOnView?: boolean;
  // Load-in: the text starts as glyph noise and resolves once the page is revealed and the element is in view.
  loadIn?: boolean;
  // Extra milliseconds before resolving, to stagger neighbouring labels.
  delay?: number;
}

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// CRT-style scramble: an overlay runs through Cyrillic and Bauhaus glyphs and resolves from left to right over the real text,
// which never leaves the page and never changes, so the layout holds still. The noise is painted from an attribute instead of
// being written into the document, so a reader that copies the page's text at any moment, such as a search engine or an
// assistant, gets the words alone. The real text is hidden with opacity and not `visibility`, so screen readers keep it too.
export default function GlitchText({
  text,
  as: Tag = 'span',
  className,
  speed,
  glyphHold = GLITCH_GLYPH_HOLD_MS,
  glitchOnHover = true,
  glitchOnMount = false,
  glitchOnView = false,
  loadIn = false,
  delay = 0,
}: GlitchTextProps) {
  const locale = useLocale();
  const isChinese = locale === 'zh-hk';
  const rootRef = useRef<HTMLElement>(null);
  const baseRef = useRef<HTMLSpanElement>(null);
  const overlayRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef(text);
  const activeRef = useRef(false);
  const rafRef = useRef(0);
  const viewedRef = useRef(false);

  textRef.current = text;
  const msPerChar = Math.max(4, speed ?? (isChinese ? 1 : 10));
  const onView = glitchOnView || loadIn;

  const finish = useCallback(() => {
    const base = baseRef.current;
    const overlay = overlayRef.current;
    if (overlay) {
      delete overlay.dataset.glyphs;
      overlay.style.display = 'none';
    }
    if (base) base.style.opacity = '';
    rootRef.current?.classList.remove('fx-rgb-split');
    activeRef.current = false;
  }, []);

  const run = useCallback(() => {
    if (activeRef.current || prefersReducedMotion()) return;
    const base = baseRef.current;
    const overlay = overlayRef.current;
    if (!base || !overlay) return;
    activeRef.current = true;
    base.style.opacity = '0';
    overlay.style.display = 'block';
    rootRef.current?.classList.add('fx-rgb-split');
    const start = performance.now();
    // Each noise glyph holds for about `glyphHold` milliseconds of its own rather than changing on every frame.
    const cycle = createGlitchCycler(isChinese, glyphHold);
    const tick = (now: number) => {
      const current = textRef.current;
      const progress = Math.floor((now - start) / msPerChar);
      if (progress >= Array.from(current).length) {
        finish();
        return;
      }
      overlay.dataset.glyphs = cycle(current, progress, now);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [finish, isChinese, msPerChar, glyphHold]);

  // Load-in: show noise from the browser's first paint until it is time to resolve.
  useIsomorphicLayoutEffect(() => {
    if (!loadIn || prefersReducedMotion()) return;
    const base = baseRef.current;
    const overlay = overlayRef.current;
    if (!base || !overlay) return;
    base.style.opacity = '0';
    overlay.style.display = 'block';
    overlay.dataset.glyphs = glitchFrame(textRef.current, 0, isChinese);
  }, [loadIn, isChinese]);

  useEffect(() => {
    if (!glitchOnMount) return;
    const timer = window.setTimeout(run, 200 + delay);
    return () => clearTimeout(timer);
  }, [glitchOnMount, run, delay]);

  useEffect(() => {
    const root = rootRef.current;
    if (!onView || !root) return;
    let timer = 0;
    let observer: IntersectionObserver | null = null;
    const off = onPageReveal(() => {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting && !viewedRef.current) {
            viewedRef.current = true;
            timer = window.setTimeout(run, (loadIn ? 60 : 100) + delay);
            observer?.disconnect();
          }
        },
        { rootMargin: loadIn ? '0px 0px -6% 0px' : '-30px' },
      );
      observer.observe(root);
    });
    return () => {
      off();
      observer?.disconnect();
      clearTimeout(timer);
    };
  }, [onView, loadIn, run, delay]);

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  // Hover only: a tap on a touch screen is a navigation, not a hover, and must not nudge the text.
  const onEnter = (event: PointerEvent) => {
    if (!glitchOnHover || event.pointerType === 'touch') return;
    run();
    if (rootRef.current && !prefersReducedMotion()) gsap.to(rootRef.current, { scale: 1.01, duration: 0.2 });
  };
  const onLeave = (event: PointerEvent) => {
    if (glitchOnHover && event.pointerType !== 'touch' && rootRef.current) gsap.to(rootRef.current, { scale: 1, duration: 0.25 });
  };

  return (
    <Tag ref={rootRef} className={`glitch-text ${className ?? ''}`} onPointerEnter={onEnter} onPointerLeave={onLeave}>
      <span ref={baseRef} className="glitch-base">
        {text}
      </span>
      <span ref={overlayRef} className="glitch-overlay no-print" aria-hidden="true" style={{ display: 'none' }} />
    </Tag>
  );
}
