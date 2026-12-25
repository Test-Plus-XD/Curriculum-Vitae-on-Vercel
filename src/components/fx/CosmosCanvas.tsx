'use client';

import { useEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '@/lib/gsap';

interface Star {
  x: number;
  y: number;
  layer: 0 | 1 | 2;
  r: number;
  phase: number;
  speed: number;
  tint: 0 | 1 | 2;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const DEPTH = [0.25, 0.6, 1.2];
const POINTER_PX = [4, 10, 22];
const SCROLL_FACTOR = [0.03, 0.08, 0.16];

/**
 * The night sky: stars in three depth layers that drift with the pointer and the scroll and twinkle, with a shooting star
 * now and then. It is only drawn when it can be seen, which is at night or, by day, through the hole in the 404 page
 * (`data-pose="hole"` on the stage). Drawn on the GSAP ticker; reduced motion gets a single still frame.
 */
export default function CosmosCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduced = prefersReducedMotion();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars: Star[] = [];
    const meteors: Meteor[] = [];
    // Whether any sky can be seen at the moment.
    const isVisible = () => document.documentElement.classList.contains('dark') || canvas.parentElement?.dataset.pose === 'hole';
    let visible = isVisible();
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    let nextMeteor = 2 + Math.random() * 4;
    let time = 0;

    const makeStar = (): Star => {
      const layer = (Math.random() < 0.55 ? 0 : Math.random() < 0.7 ? 1 : 2) as Star['layer'];
      return {
        x: Math.random(),
        y: Math.random(),
        layer,
        r: (0.4 + Math.random() * 0.8) * DEPTH[layer] + (layer === 2 ? 0.6 : 0.2),
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 1.8,
        tint: (Math.random() < 0.7 ? 0 : Math.random() < 0.6 ? 1 : 2) as Star['tint'],
      };
    };

    // Sized to the stage (which uses the large viewport height), so mobile toolbars do not resize it. When
    // the stage really does change size, the existing stars are kept — only a few are added or dropped — so
    // the sky never reshuffles under the reader.
    const build = () => {
      const host = canvas.parentElement;
      const nextWidth = host?.clientWidth || window.innerWidth;
      const nextHeight = host?.clientHeight || window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextWidth === width && nextHeight === height && nextDpr === dpr) return;
      dpr = nextDpr;
      width = nextWidth;
      height = nextHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(240, Math.max(60, (width * height) / 6500)) * (width < 640 ? 0.6 : 1));
      if (count > stars.length) stars.push(...Array.from({ length: count - stars.length }, makeStar));
      else stars.length = count;
    };

    const colour = (tint: Star['tint'], alpha: number) => {
      if (tint === 1) return `rgba(255,190,90,${alpha})`;
      if (tint === 2) return `rgba(255,110,70,${alpha})`;
      return `rgba(255,244,228,${alpha})`;
    };

    const draw = (dt: number) => {
      time += dt;
      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3);
      pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3);
      const scroll = window.scrollY;
      ctx.clearRect(0, 0, width, height);

      for (const s of stars) {
        const ox = (pointer.x - 0.5) * -POINTER_PX[s.layer];
        const oy = (pointer.y - 0.5) * -POINTER_PX[s.layer];
        const y = (((s.y * height - scroll * SCROLL_FACTOR[s.layer] + oy) % height) + height) % height;
        const x = s.x * width + ox;
        const twinkle = reduced ? 0.8 : 0.55 + 0.45 * Math.sin(time * s.speed + s.phase);
        ctx.beginPath();
        ctx.fillStyle = colour(s.tint, twinkle * (0.35 + s.layer * 0.25));
        if (s.layer === 2) {
          // Foreground stars: a small cross glint.
          ctx.fillRect(x - s.r * 2.2, y - 0.35, s.r * 4.4, 0.7);
          ctx.fillRect(x - 0.35, y - s.r * 2.2, 0.7, s.r * 4.4);
        }
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduced) {
        nextMeteor -= dt;
        if (nextMeteor <= 0) {
          nextMeteor = 4 + Math.random() * 7;
          const fromLeft = Math.random() < 0.5;
          meteors.push({
            x: fromLeft ? Math.random() * width * 0.5 : width * (0.5 + Math.random() * 0.5),
            y: Math.random() * height * 0.4,
            vx: (fromLeft ? 1 : -1) * (520 + Math.random() * 380),
            vy: 220 + Math.random() * 160,
            life: 1,
          });
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.life -= dt * 1.1;
          if (m.life <= 0) {
            meteors.splice(i, 1);
            continue;
          }
          const tail = 0.16;
          const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * tail, m.y - m.vy * tail);
          grad.addColorStop(0, `rgba(255,236,200,${m.life})`);
          grad.addColorStop(0.3, `rgba(255,140,40,${m.life * 0.5})`);
          grad.addColorStop(1, 'rgba(219,91,0,0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x - m.vx * tail, m.y - m.vy * tail);
          ctx.stroke();
        }
      }
    };

    const tick = (_t: number, deltaMs: number) => {
      if (visible) draw(Math.min(deltaMs, 50) / 1000);
    };
    const still = () => draw(0);

    build();
    if (reduced) still();
    else gsap.ticker.add(tick);

    const onResize = () => {
      build();
      if (reduced) still();
    };
    const onMove = (e: PointerEvent) => {
      // Parallax follows a mouse or pen. A finger on a phone is tapping or scrolling: following it would slide
      // the whole sky towards every tap, visibly shifting it during theme changes and page transitions.
      if (e.pointerType === 'touch') return;
      pointer.tx = e.clientX / width;
      pointer.ty = e.clientY / height;
    };
    const skyObserver = new MutationObserver(() => {
      visible = isVisible();
      if (reduced) still();
    });
    skyObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    if (canvas.parentElement) skyObserver.observe(canvas.parentElement, { attributes: true, attributeFilter: ['data-pose'] });
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onMove, { passive: true });

    return () => {
      gsap.ticker.remove(tick);
      skyObserver.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={ref} className="cosmos-canvas" aria-hidden="true" />;
}
