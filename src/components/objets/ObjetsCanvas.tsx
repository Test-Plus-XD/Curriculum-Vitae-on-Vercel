'use client';

import { useRef } from 'react';
import { useGSAP, gsap, ScrollTrigger, prefersReducedMotion } from '@/lib/gsap';
import { isCovered, watchView } from '@/lib/reveal';
import { createStage, type Stage } from '../readymade/stage';
import { takeRig } from './rig';
import { buildObjets, type ObjetsPiece } from './scene';

interface Props {
  // Whether the baked print hangs from the wire at this moment.
  printed: () => boolean;
  // Receives the mobile's action, a gust of wind, once it is running (null again on unmount).
  onReady: (act: (() => void) | null) => void;
  onFail: () => void;
}

interface Anchor {
  x: number;
  y: number;
}

// The WebGL side of the found-object mobile: creates the readymade stage and drives the mobile every frame while it is visible. The objects are
// let down on their strings as soon as somebody can see it, and a breath of wind sets them turning. If the baked print had to hang there
// before, the live objects take its place in the same pose, and only the wind comes. The strings and catalogue tags live in the figure's SVG;
// every frame their ends are moved to the projected hanging points, so the wire and the prints stay tied together through the swing and the
// pointer parallax.
//
// All GSAP work lives in the useGSAP context (reverted on unmount); the stage disposes every geometry,
// material and texture.
export default function ObjetsCanvas({ printed, onReady, onFail }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useGSAP(
    (context, contextSafe) => {
      const canvas = canvasRef.current;
      const host = canvas?.parentElement;
      const figure = host?.parentElement;
      if (!canvas || !host || !figure) return;
      const rig = figure.querySelector<SVGSVGElement>('.objets-rig');
      const tie = rig && takeRig(rig);
      const ends: Anchor[] = [];

      let stage: Stage;
      try {
        stage = createStage(canvas, host, {
          fov: 32,
          // These prints are smaller than the big readymades, so their margin is narrower and their shadow plate closer and thinner.
          print: { margin: 5, shadow: [6, 8], shadowStrength: 0.38, seed: 2.3 },
        });
      } catch {
        onFail();
        return;
      }

      const reduced = prefersReducedMotion();
      // Phones draw at most 30 frames a second; the halftone does not need more.
      const minFrame = window.matchMedia('(pointer: coarse)').matches ? 1 / 31 : 0;
      let piece: ObjetsPiece | null = null;
      let disposed = false;
      let visible = false;
      let time = 0;
      let pending = 0;
      const cleanups: (() => void)[] = [];

      // Moves the wire, the strings and their tags onto the objects.
      const syncRig = () => {
        if (!piece) return;
        for (let index = 0; index < piece.count; index += 1) piece.anchor(index, (ends[index] ??= { x: 0, y: 0 }));
        tie?.(Math.max(1, stage.width), Math.max(1, stage.height), ends);
      };

      const draw = () => {
        if (!piece) return;
        piece.update(time, 0);
        syncRig();
        stage.render();
      };

      // As with the readymades, a page change has the graphics card to itself.
      const frame = (_t: number, deltaMs: number) => {
        if (!visible || !piece || isCovered()) return;
        pending += Math.min(deltaMs, 50) / 1000;
        if (pending < minFrame) return;
        const dt = Math.min(pending, 0.05);
        pending = 0;
        time += dt;
        piece.update(time, dt);
        syncRig();
        stage.render();
      };

      // What the mobile does by itself as soon as a part of it can be seen.
      let seen = false;
      let entrance: (() => void) | null = null;
      const enter = () => {
        if (!seen || !entrance) return;
        entrance();
        entrance = null;
      };

      const offView = watchView(host, (inView) => (visible = inView));
      const offSight = watchView(
        host,
        (inView) => {
          seen = inView;
          enter();
        },
        '-18% 0px',
      );
      const ro = new ResizeObserver(() => {
        if (!stage.resize()) return;
        // Browser zoom and rotation change the stage box: re-frame the mobile, and re-hang it if the box
        // crossed the phone/wide breakpoint.
        piece?.layout();
        syncRig();
        draw();
      });
      ro.observe(host);

      buildObjets(stage)
        .then(async (animate) => {
          if (!disposed) await stage.prepare();
          return animate;
        })
        .then((animate) => {
          if (disposed) return;
          const run = () => {
            piece = animate();
            // The stage may have resized while the models were loading.
            piece.layout();

            // Pointer: mouse and pen only, so a finger scrolling past never tilts the mobile.
            const onMove = (event: PointerEvent) => {
              if (event.pointerType === 'touch') return;
              const r = host.getBoundingClientRect();
              piece!.look(((event.clientX - r.left) / r.width) * 2 - 1, -(((event.clientY - r.top) / r.height) * 2 - 1));
            };
            const onLeave = () => piece!.look(0, 0);
            host.addEventListener('pointermove', onMove);
            host.addEventListener('pointerleave', onLeave);
            cleanups.push(() => {
              host.removeEventListener('pointermove', onMove);
              host.removeEventListener('pointerleave', onLeave);
            });

            // A tap or click sets the prints swinging; nothing to set in motion under reduced motion.
            const onTap = () => piece!.gust();
            if (!reduced) {
              host.addEventListener('click', onTap);
              cleanups.push(() => host.removeEventListener('click', onTap));
            }

            ScrollTrigger.create({
              trigger: figure,
              start: 'top bottom',
              end: 'bottom top',
              onUpdate: (self) => piece!.scroll(self.progress),
            });

            // The first frame is drawn before the figure hears of it. Under reduced motion it is the only one, and there is no wind.
            const quiet = reduced || printed();
            if (!quiet) piece.raise();
            draw();
            onReady(reduced ? () => {} : onTap);
            if (reduced) return;
            gsap.ticker.add(frame);
            const arrive = quiet ? () => void gsap.delayedCall(0.4, onTap) : piece.letDown;
            entrance = contextSafe ? (contextSafe(arrive) as () => void) : arrive;
            enter();
          };
          const safe = contextSafe ? contextSafe(run) : run;
          safe();
        })
        .catch(() => {
          if (!disposed) onFail();
        });

      return () => {
        disposed = true;
        onReady(null);
        gsap.ticker.remove(frame);
        offView();
        offSight();
        ro.disconnect();
        cleanups.forEach((fn) => fn());
        stage.dispose();
      };
    },
    { scope: canvasRef },
  );

  return <canvas ref={canvasRef} className="objets-canvas" aria-hidden="true" />;
}