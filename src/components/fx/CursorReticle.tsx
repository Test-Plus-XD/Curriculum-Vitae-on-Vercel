'use client';

import { useRef } from 'react';
import { gsap, useGSAP, FULL_MOTION, FINE_POINTER } from '@/lib/gsap';

const INTERACTIVE = 'a, button, [role="button"], input, select, textarea, [data-cursor]';
// The negative stays held only while the pointer remains within this radius of its press point.
const INVERT_HOLD_MOVE_THRESHOLD = 10;
// How long after a movement, a scroll or a change of the theme or the page the reticle looks at what lies under it, in milliseconds, and
// when it looks once more, because a colour may still be changing there: a line turns black when it is pointed at.
const LOOK_AFTER = 50;
const LOOK_AGAIN_AFTER = 340;
// The width of the ring round something that can be clicked, in pixels.
const LOCKED_RING = 65;

// The numbers in a computed colour: red, green and blue, and how solid it is where that is not fully.
const channels = (colour: string) => (colour.match(/[\d.]+/g) ?? []).map(Number);

// What the ring mostly lies on. A link that is smaller than the ring is only its hub: there the ground round the link counts.
function groundOf(element: Element): Element {
  const { width, height } = element.getBoundingClientRect();
  const share = (Math.min(width, LOCKED_RING) * Math.min(height, LOCKED_RING)) / LOCKED_RING ** 2;
  return share < 0.6 && element.parentElement ? groundOf(element.parentElement) : element;
}

// Whether the page's shape lies bare at a point, without any paper pasted over it.
function isOnShape(ground: Element, shape: SVGGeometryElement, x: number, y: number): boolean {
  if (!shape.isPointInFill(new DOMPoint(x, y))) return false;
  for (let layer: Element | null = ground; layer && layer.tagName !== 'MAIN'; layer = layer.parentElement) {
    const { backgroundColor, backgroundImage } = getComputedStyle(layer);
    if (backgroundImage !== 'none' || (channels(backgroundColor)[3] ?? 1) > 0.5) return false;
  }
  return true;
}

// Whether a pale reticle stands out better at a point than a dark one: on dark grounds and on red ones. The colour of the text tells how
// dark a ground is, whatever paints it, because text always stands out from what is behind it on this site. Only the page's shape has to
// be asked for itself: it is red, or, on the 404 page, a hole through which one sees the night by day and the day by night.
function needsPale(element: Element, x: number, y: number): boolean {
  const ground = groundOf(element);
  const shape = document.querySelector<SVGGeometryElement>('.page-shape-ink');
  if (shape && isOnShape(ground, shape, x, y)) {
    const isHole = shape.closest<HTMLElement>('.bg-stage')?.dataset.pose === 'hole';
    return !(isHole && document.documentElement.classList.contains('dark'));
  }
  const [red, green, blue] = channels(getComputedStyle(ground).color);
  return red * 0.299 + green * 0.587 + blue * 0.114 > 140;
}

// A targeting reticle that trails the pointer and locks onto interactive elements (rotating 45° and
// widening). While it is actually on screen it becomes the pointer: html.cursor-fx hides the system cursor
// (see the cursor block in globals.css). It never hides the system cursor where that would cost
// accessibility — a coarse pointer, reduced motion, forced colours, or a page whose scripts never ran all
// keep the system cursor — and the class comes back off the moment the reticle stops. Fine pointers, full
// motion only.
//
// Its colours answer to what lies behind it: a dark ring with a red glow on paper, and a pale one that glows like a
// filament on dark and on red grounds, such as the footer (`data-pale`).
//
// The dot is the hotspot, so it is written straight from the pointer event (no tween, no wait for the next
// tick); only the ring trails. A left press also prints the page in negative around the pointer: a disc that
// fades from full strength at the centre to nothing at its rim, opens with a ripple, holds while the button is
// down and ripples away on release (`.cursor-invert`, backdrop filters just beneath the reticle, so the
// reticle itself is never inverted).
export default function CursorReticle() {
  const ref = useRef<HTMLDivElement>(null);
  const invertRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const el = ref.current;
    const layer = invertRef.current;
    if (!el || !layer) return;
    const mm = gsap.matchMedia();
    mm.add(`${FULL_MOTION} and ${FINE_POINTER}`, () => {
      const ring = el.querySelector<HTMLElement>('[data-ring]');
      const dot = el.querySelector<HTMLElement>('[data-dot]');
      gsap.set([ring, dot], { xPercent: -50, yPercent: -50, x: -100, y: -100, force3D: true });
      const rx = gsap.quickTo(ring, 'x', { duration: 0.22, ease: 'power3.out' });
      const ry = gsap.quickTo(ring, 'y', { duration: 0.22, ease: 'power3.out' });
      const dx = gsap.quickSetter(dot, 'x', 'px');
      const dy = gsap.quickSetter(dot, 'y', 'px');
      let locked = false;
      let shown = false;
      let place = { x: 0, y: 0 };
      let soon = 0;
      let later = 0;
      // Fits the reticle's colours to what lies under it.
      const look = () => {
        soon = 0;
        const under = shown && document.elementFromPoint(place.x, place.y);
        if (under) el.toggleAttribute('data-pale', needsPale(under, place.x, place.y));
      };
      // Something else may have come under the pointer, by its own movement or because the page was scrolled.
      const stir = () => {
        soon ||= window.setTimeout(look, LOOK_AFTER);
        window.clearTimeout(later);
        later = window.setTimeout(look, LOOK_AGAIN_AFTER);
      };
      // Only decoration until a mouse moves; from then the reticle is the pointer, so the system cursor goes.
      const markCursor = () => document.documentElement.classList.add('cursor-fx');
      const unmarkCursor = () => document.documentElement.classList.remove('cursor-fx');

      const move = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > INVERT_HOLD_MOVE_THRESHOLD) release();
        if (!shown) {
          shown = true;
          markCursor();
          place = { x: e.clientX, y: e.clientY };
          look();
          // Appear at once: the system cursor is already hidden, so it must not fade in from nothing. If the pointer was away for a moment only,
          // it is still fading out, and that has to stop.
          gsap.set(el, { autoAlpha: 1, overwrite: true });
        }
        place = { x: e.clientX, y: e.clientY };
        stir();
        rx(e.clientX);
        ry(e.clientY);
        dx(e.clientX);
        dy(e.clientY);
        const target = (e.target as Element | null)?.closest?.(INTERACTIVE);
        if (!!target !== locked) {
          locked = !!target;
          gsap.to(ring, {
            scale: locked ? 1.7 : 1,
            rotation: locked ? 45 : 0,
            borderRadius: locked ? '2px' : '50%',
            duration: 0.35,
            ease: 'back.out(2)',
          });
          gsap.to(dot, { scale: locked ? 0 : 1, duration: 0.2 });
        }
      };
      const out = () => {
        shown = false;
        unmarkCursor();
        gsap.to(el, { autoAlpha: 0, duration: 0.3 });
      };
      // Pen and finger are not this reticle's pointer: give the system cursor back instead of hiding it behind
      // a reticle that will not follow. A hybrid device moves between the mouse and the pen freely.
      const otherPointer = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' && shown) out();
      };
      // A negative print of the page under the click: a disc that opens with a ripple, holds (breathing) for as
      // long as the button is down, and on release swells and fades behind a second ripple.
      let held: { disc: HTMLElement; breathe: gsap.core.Tween; x: number; y: number } | null = null;
      const spot = (className: string, x: number, y: number) => {
        const node = document.createElement('span');
        node.className = className;
        node.style.left = `${x}px`;
        node.style.top = `${y}px`;
        layer.appendChild(node);
        return node;
      };
      const ripple = (x: number, y: number) => {
        const ring = spot('cursor-invert-ring', x, y);
        gsap.fromTo(
          ring,
          { scale: 0.2, autoAlpha: 1 },
          { scale: 1, autoAlpha: 0, duration: 0.95, ease: 'power2.out', onComplete: () => ring.remove() },
        );
      };
      const release = () => {
        if (!held) return;
        const { disc, breathe, x, y } = held;
        held = null;
        breathe.kill();
        ripple(x, y);
        gsap.to(disc, {
          scale: 1.3,
          autoAlpha: 0,
          duration: 0.6,
          ease: 'power2.out',
          overwrite: true,
          onComplete: () => disc.remove(),
        });
      };
      const press = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        release();
        const { clientX: x, clientY: y } = e;
        const disc = spot('cursor-invert-disc', x, y);
        gsap.fromTo(disc, { scale: 0.08 }, { scale: 1, duration: 0.6, ease: 'expo.out' });
        const breathe = gsap.to(disc, { scale: 1.06, duration: 1.2, delay: 0.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
        ripple(x, y);
        held = { disc, breathe, x, y };
      };
      const down = (e: PointerEvent) => {
        gsap.to(ring, { scale: '-=0.25', duration: 0.12, yoyo: true, repeat: 1 });
        press(e);
      };

      window.addEventListener('pointermove', move, { passive: true });
      window.addEventListener('pointermove', otherPointer, { passive: true });
      window.addEventListener('scroll', stir, { passive: true });
      // A click may change the theme or the page under a pointer that keeps still.
      const changed = new MutationObserver(stir);
      changed.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-cover'] });
      document.documentElement.addEventListener('pointerleave', out);
      window.addEventListener('pointerdown', down);
      // Every way a press can end lets the negative go: release, a cancelled pointer (native drag, touch
      // takeover), the window losing focus, or the pointer leaving the page.
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      window.addEventListener('blur', release);
      document.documentElement.addEventListener('pointerleave', release);
      return () => {
        unmarkCursor();
        layer.replaceChildren();
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', release);
        window.removeEventListener('blur', release);
        document.documentElement.removeEventListener('pointerleave', release);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointermove', otherPointer);
        window.removeEventListener('scroll', stir);
        changed.disconnect();
        window.clearTimeout(soon);
        window.clearTimeout(later);
        document.documentElement.removeEventListener('pointerleave', out);
        window.removeEventListener('pointerdown', down);
      };
    });
  });

  return (
    <>
      <div ref={invertRef} className="cursor-invert no-print" aria-hidden="true" />
      <div ref={ref} className="cursor-reticle no-print" aria-hidden="true">
        <span data-ring className="cursor-ring" />
        <span data-dot className="cursor-dot" />
      </div>
    </>
  );
}
