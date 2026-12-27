'use client';

import { useEffect, useRef } from 'react';
import { useLocale } from 'next-intl';
import { gsap, ScrollTrigger, Draggable, prefersReducedMotion, removeDraggable } from '@/lib/gsap';
import { isCovered, onPageSettled, watchView } from '@/lib/reveal';
import { THROW_EVENT } from './show';
import { createStage, type Stage } from './stage';
import { WORKS, type WorkName } from './works';
import type { Piece } from './works/types';

interface Props {
  work: WorkName;
  // Whether the baked print stands in the piece's place at this moment.
  printed: () => boolean;
  // Receives the piece's action once it is running (null again on unmount).
  onReady: (act: (() => void) | null) => void;
  onFail: () => void;
}

// The WebGL side of a readymade: creates the stage, builds the piece and drives it every frame while it is visible. The piece makes its entrance
// as soon as it is ready and in the window; one that stands on a seesaw waits until that throws it into the air. If its baked print had to stand
// in for it, the piece takes over in the same pose, so that nobody sees the exchange, and then greets with its own action. All GSAP work lives
// in one context, reverted on unmount; the stage disposes every geometry, material and texture.
export default function ReadymadeCanvas({ work, printed, onReady, onFail }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const locale = useLocale();

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const entry = WORKS[work];
    // The seesaw moves the piece itself, so what is measured is the place where it belongs.
    const place = host.closest<HTMLElement>('.readymade-stage') ?? host;

    let stage: Stage;
    try {
      stage = createStage(canvas, host, entry.stage);
    } catch {
      onFail();
      return;
    }

    const ctx = gsap.context(() => {});
    const reduced = prefersReducedMotion();
    // Phones draw at most 30 frames a second: the halftone does not need more, and the battery will thank us.
    const minFrame = window.matchMedia('(pointer: coarse)').matches ? 1 / 31 : 0;
    let piece: Piece | null = null;
    let disposed = false;
    let visible = false;
    let time = 0;
    let pending = 0;
    // What the piece does by itself as soon as it can be seen.
    let entrance: (() => void) | null = null;
    // How far the figure has come through the window. The piece follows gently from the middle, which is the pose of the baked print.
    const passage = { reached: 0.5, shown: 0.5, velocity: 0 };
    const cleanups: (() => void)[] = [];

    const draw = () => {
      if (!piece) return;
      piece.update(time, 0);
      stage.render();
    };
    // Nothing is drawn while a page change has the window: it needs the graphics card more, and nobody would see it.
    const frame = (_t: number, deltaMs: number) => {
      if (!visible || !piece || isCovered()) return;
      pending += Math.min(deltaMs, 50) / 1000;
      if (pending < minFrame) return;
      const dt = Math.min(pending, 0.05);
      pending = 0;
      time += dt;
      passage.shown += (passage.reached - passage.shown) * (1 - Math.exp(-dt * 3));
      piece.scroll?.(passage.shown, passage.velocity);
      passage.velocity = 0;
      piece.update(time, dt);
      stage.render();
    };
    const enter = () => {
      if (!visible || !entrance) return;
      ctx.add(entrance);
      entrance = null;
    };

    const offView = watchView(place, (inView) => {
      visible = inView;
      enter();
    });
    // The first picture of a piece costs the page a moment, which would show while the wall of a page change is being ripped away.
    let offSettled = () => {};
    const settled = new Promise<void>((resolve) => {
      offSettled = onPageSettled(resolve);
    });
    const ro = new ResizeObserver(() => {
      if (stage.resize()) draw();
    });
    ro.observe(host);

    entry
      .build(stage, { locale })
      .then(async (animate) => {
        if (!disposed) await stage.prepare();
        await settled;
        return animate;
      })
      .then((animate) => {
        if (disposed) return;
        ctx.add(() => {
          piece = animate();
          const current = piece;

          // Pointer: mouse and pen only, so a finger scrolling past never turns the piece.
          const onMove = (e: PointerEvent) => {
            if (e.pointerType === 'touch') return;
            const r = host.getBoundingClientRect();
            current.look?.(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
          };
          const onLeave = () => current.look?.(0, 0);
          host.addEventListener('pointermove', onMove);
          host.addEventListener('pointerleave', onLeave);
          cleanups.push(() => {
            host.removeEventListener('pointermove', onMove);
            host.removeEventListener('pointerleave', onLeave);
          });

          ScrollTrigger.create({
            trigger: place,
            start: 'top bottom',
            end: 'bottom top',
            onUpdate: (self) => {
              passage.reached = self.progress;
              passage.velocity = self.getVelocity();
            },
          });

          const act = ctx.add('act', () => current.act()) as () => void;
          if (entry.drag) {
            // Horizontal drags spin; vertical touch scrolling is left to the browser; a plain click acts.
            const [draggable] = Draggable.create(document.createElement('div'), {
              trigger: host,
              type: 'x',
              allowNativeTouchScrolling: true,
              onDrag(this: Draggable) {
                current.drag?.(this.deltaX);
              },
              onClick: act,
            });
            cleanups.push(() => removeDraggable(draggable));
          } else {
            host.addEventListener('click', act);
            cleanups.push(() => host.removeEventListener('click', act));
          }

          // The first frame is drawn before the figure hears of it. Under reduced motion it is the only one.
          const { intro, greet } = current;
          const quiet = reduced || printed();
          intro.progress(quiet ? 1 : 0, true);
          draw();
          if (!reduced) gsap.ticker.add(frame);
          onReady(act);
          if (quiet) {
            entrance = () => void gsap.delayedCall(reduced ? 0 : 0.4, greet ?? current.act);
          } else if (entry.thrown) {
            const onThrow = (event: Event) => void ((event as CustomEvent<boolean>).detail ? intro.play() : intro.progress(1));
            host.addEventListener(THROW_EVENT, onThrow, { once: true });
            cleanups.push(() => host.removeEventListener(THROW_EVENT, onThrow));
          } else {
            entrance = () => void intro.play();
          }
          enter();
        });
      })
      .catch(() => {
        if (!disposed) onFail();
      });

    return () => {
      disposed = true;
      onReady(null);
      gsap.ticker.remove(frame);
      offSettled();
      offView();
      ro.disconnect();
      cleanups.forEach((fn) => fn());
      ctx.revert();
      stage.dispose();
    };
  }, [work, locale, printed, onReady, onFail]);

  return <canvas ref={canvasRef} className="readymade-canvas" aria-hidden="true" />;
}
