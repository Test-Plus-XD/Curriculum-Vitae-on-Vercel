'use client';

import { useEffect, useRef } from 'react';
import { useLocale } from 'next-intl';
import { gsap, ScrollTrigger, Draggable, prefersReducedMotion, removeDraggable } from '@/lib/gsap';
import { isCovered, watchView } from '@/lib/reveal';
import { createStage, type Stage } from './stage';
import { WORKS, type WorkName } from './works';
import type { Piece } from './works/types';

interface Props {
  work: WorkName;
  // Receives the piece's action once it is running (null again on unmount).
  onReady: (act: (() => void) | null) => void;
  onFail: () => void;
}

// The WebGL side of a readymade: creates the stage, builds the piece and drives it every frame while it is visible. The piece takes over from
// its own baked print in the same pose, so nobody sees the exchange, and then greets with its own action, once, as soon as it is seen: the
// wheel turns, the head is refitted. All GSAP work lives in one context, reverted on unmount; the stage disposes every geometry, material
// and texture.
export default function ReadymadeCanvas({ work, onReady, onFail }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const locale = useLocale();

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const entry = WORKS[work];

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
    let greeted = false;
    let time = 0;
    let pending = 0;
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
    // It waits until the print has faded, and until the figure is in the window.
    const greet = () => {
      if (greeted || !piece || !visible) return;
      greeted = true;
      const { greet: hello, act } = piece;
      ctx.add(() => gsap.delayedCall(reduced ? 0 : 0.4, hello ?? act));
    };

    const offView = watchView(host, (inView) => {
      visible = inView;
      greet();
    });
    const ro = new ResizeObserver(() => {
      if (stage.resize()) draw();
    });
    ro.observe(host);

    entry
      .build(stage, { locale })
      .then(async (animate) => {
        if (!disposed) await stage.prepare();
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
            trigger: host,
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

          // The first frame is drawn before the print steps aside. Under reduced motion it is the only one.
          piece.intro.progress(1, true);
          draw();
          if (!reduced) gsap.ticker.add(frame);
          onReady(act);
          greet();
        });
      })
      .catch(() => {
        if (!disposed) onFail();
      });

    return () => {
      disposed = true;
      onReady(null);
      gsap.ticker.remove(frame);
      offView();
      ro.disconnect();
      cleanups.forEach((fn) => fn());
      ctx.revert();
      stage.dispose();
    };
  }, [work, locale, onReady, onFail]);

  return <canvas ref={canvasRef} className="readymade-canvas" aria-hidden="true" />;
}
