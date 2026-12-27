'use client';

// Coordination between the page-transition cover and entrance animations. While the cover is on screen
// (`<html data-cover="on">`), entrance animations wait for the `fx:reveal` event so they play in view
// instead of behind the cover. While its two halves are being pulled away the attribute says `leaving`, and
// `fx:uncovered` follows once they have left the window.
export const REVEAL_EVENT = 'fx:reveal';
export const UNCOVERED_EVENT = 'fx:uncovered';

export function isCovered(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.cover === 'on';
}

export function onPageReveal(callback: () => void): () => void {
  if (!isCovered()) {
    callback();
    return () => {};
  }
  const handler = () => callback();
  window.addEventListener(REVEAL_EVENT, handler, { once: true });
  return () => window.removeEventListener(REVEAL_EVENT, handler);
}

// Run `play` once the page is revealed, wrapped in the given GSAP context so its animations are reverted
// with that context. Inside a `gsap.matchMedia()` handler, pass the handler's own `contextSafe` (its second
// argument) — never useGSAP's, which would make the two contexts reference each other and recurse on revert.
// Returns a cleanup function, so it can be returned straight from the handler.
export function playOnReveal(contextSafe: ((fn: () => void) => unknown) | undefined, play: () => void): () => void {
  const safe = contextSafe ? (contextSafe(play) as () => void) : play;
  return onPageReveal(safe);
}

// Dispatched once the opening sequence has finished and been taken down (or skipped).
export const OPENING_END_EVENT = 'fx:opening-end';

export function isOpening(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.opening === 'on';
}

// Run `callback` once the page is revealed and whatever revealed it has left the window. For heavy work — mounting
// a WebGL scene, painting canvas textures — that would otherwise compete with the opening's last frames, or with
// the wall being ripped away, while the entrances are already showing. Returns a cleanup function.
export function onPageSettled(callback: () => void): () => void {
  let offEnd = () => {};
  const offReveal = onPageReveal(() => {
    const leaving = document.documentElement.dataset.cover === 'leaving';
    const end = isOpening() ? OPENING_END_EVENT : leaving ? UNCOVERED_EVENT : null;
    if (!end) {
      callback();
      return;
    }
    const handler = () => callback();
    window.addEventListener(end, handler, { once: true });
    offEnd = () => window.removeEventListener(end, handler);
  });
  return () => {
    offReveal();
    offEnd();
  };
}

// Tells whenever an element comes into the window or leaves it; `margin` widens or narrows the window, as in CSS. A busy page is given several
// reports at once, the oldest first, and only the last of them is still true: whoever reads the first may wait for ever. Returns a cleanup
// function.
export function watchView(element: Element, onChange: (visible: boolean) => void, margin = '0px'): () => void {
  const watcher = new IntersectionObserver((reports) => onChange(reports[reports.length - 1].isIntersecting), { rootMargin: margin });
  watcher.observe(element);
  return () => watcher.disconnect();
}

// Frames that have to come in time, one after the other, before the page counts as calm; how late one may be; and how long to wait for that at
// most, both in milliseconds.
const CALM_FRAMES = 3;
const LATE = 40;
const PATIENCE = 600;

// Runs `callback` as soon as the frames flow and nobody is scrolling. A new WebGL context has to wait for everything that the graphics card
// still has to draw, and the whole page stands still with it, so its best moment is not when the script is idle but when nothing is left in
// the queue. Whoever is in no hurry can be more patient. In a hidden tab there are no frames, and it waits. Returns a cleanup function.
export function whenCalm(callback: () => void, patience = PATIENCE): () => void {
  let began = 0;
  let last = 0;
  let place = 0;
  let inTime = 0;
  const look = (now: number) => {
    began ||= now;
    inTime = last && now - last < LATE && window.scrollY === place ? inTime + 1 : 0;
    last = now;
    place = window.scrollY;
    if (inTime >= CALM_FRAMES || now - began > patience) callback();
    else request = requestAnimationFrame(look);
  };
  let request = requestAnimationFrame(look);
  return () => cancelAnimationFrame(request);
}

// Runs `callback` in the first moment in which a new WebGL scene disturbs nobody. Behind the wall of a page change that is at once, because
// nothing moves there and nobody sees the page; otherwise it is when the page has settled and is calm. Returns a cleanup function.
export function whenFree(callback: () => void, patience?: number): () => void {
  if (isCovered() && !isOpening()) {
    callback();
    return () => {};
  }
  let offCalm = () => {};
  const offSettled = onPageSettled(() => {
    offCalm = whenCalm(callback, patience);
  });
  return () => {
    offSettled();
    offCalm();
  };
}

// Runs `callback` once the visitor has had the page in front of them for `time` milliseconds. Nothing is drawn in a tab that lies in the
// background, so its time there does not count. Returns a cleanup function.
export function afterWatching(callback: () => void, time: number): () => void {
  let left = time;
  let since = 0;
  let clock = 0;
  const stop = () => {
    window.clearTimeout(clock);
    document.removeEventListener('visibilitychange', turn);
  };
  const run = () => {
    since = Date.now();
    clock = window.setTimeout(() => {
      stop();
      callback();
    }, left);
  };
  function turn() {
    window.clearTimeout(clock);
    if (document.hidden) left -= Date.now() - since;
    else run();
  }
  document.addEventListener('visibilitychange', turn);
  if (!document.hidden) run();
  return stop;
}

// Mark an element as initialised so the pre-hide CSS (`.js-fx [data-fx-hide]`) stops applying.
export function markReady(el: Element | null | undefined) {
  el?.classList.add('fx-ready');
}
