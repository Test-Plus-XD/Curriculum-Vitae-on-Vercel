'use client';

import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import { CHINESE_NAME, LATIN_NAME } from '@/lib/name';
import { OPENING_END_EVENT, REVEAL_EVENT } from '@/lib/reveal';
import { getYesterday } from '@/lib/yesterday';
import { callOff, nameLines, takeSet } from './ahead';
import { collageFor, frameFor, passageFor, posterFor, type Collage, type Frame, type Passage, type Poster } from './layout';
import OpeningStage from './OpeningStage';
import { pickSaying, type Saying } from './sayings';
import type { OpeningSet } from './set';
import { buildOpening, LABELS } from './timeline';

// How long the finished poster waits for the solid things before the pen strikes, if they are not there yet. Until then nothing needs them.
const PATIENCE_MS = 900;
// The longest step that the sequence takes from one frame to the next until the name has been read, in seconds. While the page is still being set up a
// slow phone loses whole seconds; the sequence then waits, or it would leap over the name. Later it does leap, because nobody should wait for long.
const STRIDE = 0.08;
// If it stalls altogether, finish anyway this long after it should have ended.
const FAILSAFE_MS = LABELS.end * 1000 + PATIENCE_MS + 4000;
// How long a sequence that is held for a photograph waits for the last of its things.
const SITTING_MS = 6000;
// By how much the window may change, in CSS pixels: a scrollbar comes and goes, and so do the bars of a telephone's browser. More than that ends the show,
// for the picture was composed for the window as it was.
const SLACK = { width: 40, height: 160 };
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock']);
// Counts runs of the opening, so a revert can tell a Strict Mode remount from a real stop.
let runs = 0;

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
};

// Run `fn` when the browser is next idle (or after `timeout` ms at the latest).
function whenIdle(fn: () => void, timeout: number) {
  const w = window as IdleWindow;
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout });
  else window.setTimeout(fn, 60);
}

// Resolves after so many milliseconds.
const pause = (time: number) => new Promise((resolve) => window.setTimeout(resolve, time));

// Everything measured for the window in which the sequence plays, and what the head says this time.
interface Plan {
  year: string;
  saying: Saying;
  frame: Frame;
  poster: Poster;
  passage: Passage;
  collage: Collage;
}

// The title sequence on a fresh visit. The HTML holds only a sheet with the first shape on it, so that the first paint already shows it, and only when
// the pre-paint gate set `html[data-opening="on"]`. The rest is laid out here for the visitor's own window; otherwise nothing is rendered.
//
// While it plays, `data-cover="on"` holds every entrance animation back. Just after the ball leaves the hand (the `reveal` beat) the cover is
// lifted and `fx:reveal` is dispatched from a fresh task, so the page does its entrance set-up while the ribbon is still a thin streak and is
// mid-entrance when the window widens. Heavy page work (WebGL scenes) waits for `fx:opening-end`, sent once the overlay has been taken down.
// Any key, click, tap, wheel or touch scroll skips to the page.
export default function OpeningSequence() {
  const t = useTranslations('opening');
  const inChinese = useLocale() === 'zh-hk';
  const rootRef = useRef<HTMLDivElement>(null);
  // Undefined until the browser knows whether the sequence plays; null when it does not, or is over.
  const [plan, setPlan] = useState<Plan | null>();

  useLayoutEffect(() => {
    if (document.documentElement.dataset.opening !== 'on' || callOff()) {
      setPlan(null);
      return;
    }
    const frame = frameFor(window.innerWidth, window.innerHeight);
    const year = getYesterday().slice(0, 4);
    setPlan({ year, saying: pickSaying(inChinese, year), frame, poster: posterFor(frame, nameLines()), passage: passageFor(frame), collage: collageFor(frame) });
  }, [inChinese]);

  useGSAP(
    () => {
      const root = rootRef.current;
      const html = document.documentElement;
      if (!root || !plan) return;

      // The window that everything was laid out for, in CSS pixels.
      const [width, height] = [plan.frame.width, plan.frame.height].map((length) => Math.round(length * plan.frame.unit));

      const mm = gsap.matchMedia();
      mm.add(FULL_MOTION, (_ctx, contextSafe) => {
        const run = ++runs;
        // Scripts are running: the CSS failsafe (for a page whose scripts never run) is no longer needed, and
        // must not hide an opening that is still waiting for its background tab to be looked at.
        html.style.animation = 'none';
        root.style.animation = 'none';
        const safe = <A extends unknown[]>(fn: (...args: A) => void) => (contextSafe ? (contextSafe(fn) as (...args: A) => void) : fn);
        const params = new URLSearchParams(window.location.search);
        const seek = params.has('at') ? Number(params.get('at')) : NaN;

        let revealed = false;
        let finished = false;
        let skipping = false;
        let disposed = false;
        let failsafe = 0;
        let set: OpeningSet | null = null;

        // Lift the cover from a fresh task, so no entrance animation ever runs inside this context.
        const release = () => {
          if (revealed) return;
          revealed = true;
          window.setTimeout(() => {
            html.dataset.cover = 'off';
            window.dispatchEvent(new Event(REVEAL_EVENT));
          }, 0);
        };

        // Stop the timers and listeners: cheap, done at once.
        const stop = () => {
          disposed = true;
          gsap.ticker.remove(keepPace);
          window.clearTimeout(failsafe);
          window.removeEventListener('keydown', onKey);
          window.removeEventListener('wheel', skip);
          window.removeEventListener('touchmove', skip);
          window.removeEventListener('resize', onResize);
          document.removeEventListener('visibilitychange', onVisible);
          root.removeEventListener('pointerdown', skip);
          root.removeEventListener('click', skip);
        };
        // Free the graphics card: the expensive part, kept off the frame that hands over to the page. The canvas was made for this one run, so it
        // leaves the page first, which lets go of its context at once.
        const strike = () => {
          set?.canvas.remove();
          set?.dispose();
          set = null;
        };
        const ended = () => window.dispatchEvent(new Event(OPENING_END_EVENT));

        const finish = () => {
          if (finished) return;
          finished = true;
          release();
          stop();
          opening.master.kill();
          // Hand over in one cheap frame: hide the overlay and give the page its scroll back. Unmounting the
          // stage and freeing the graphics card wait for the next idle moment, then heavy page work may start.
          root.style.display = 'none';
          delete html.dataset.opening;
          html.style.removeProperty('animation');
          whenIdle(() => {
            strike();
            setPlan(null);
            window.setTimeout(ended, 0);
          }, 400);
        };

        const opening = buildOpening({ ...plan, root, set: () => set, onReveal: release, onEnd: finish });
        if (process.env.NODE_ENV !== 'production') (window as Window & { __opening?: unknown }).__opening = { opening, run, set: () => set };

        // Without WebGL there is no set, and the sequence plays in flat paper.
        const things = takeSet(width, height).then(
          (built) => {
            if (disposed) {
              built.dispose();
              return null;
            }
            set = built;
            root.querySelector('[data-op="set"]')!.appendChild(built.canvas);
            return built;
          },
          () => null,
        );

        const skip = safe(() => {
          if (finished || skipping) return;
          skipping = true;
          if (opening.master.time() >= LABELS.window) {
            opening.master.timeScale(3);
            return;
          }
          opening.master.pause();
          release();
          gsap.to(root, { opacity: 0, duration: 0.35, ease: 'power2.in', onComplete: finish });
        });
        const onKey = (e: KeyboardEvent) => {
          if (!MODIFIERS.has(e.key)) skip();
        };
        const onResize = () => {
          if (Math.abs(window.innerWidth - width) > SLACK.width || Math.abs(window.innerHeight - height) > SLACK.height) skip();
        };

        // Runs before GSAP moves anything in a frame, and puts the beginning of the timeline off by whatever the frame came too late.
        const keepPace = (_time: number, delta: number) => {
          const late = delta / 1000 - STRIDE;
          if (late > 0 && opening.master.time() < LABELS.scatter && !opening.master.paused()) opening.master.startTime(opening.master.startTime() + late);
        };

        const start = safe(() => {
          if (disposed || skipping) return;
          if (Number.isFinite(seek)) {
            // A testing aid: ?intro=1&at=2.5 holds the opening at that moment (callbacks on the way still run).
            opening.master.pause(seek, false);
            opening.draw();
            return;
          }
          opening.master.play(0);
          gsap.ticker.add(keepPace, false, true);
          failsafe = window.setTimeout(safe(finish), FAILSAFE_MS);
        });
        const goOn = safe(() => {
          if (!finished && !skipping) opening.master.play();
        });
        if (!Number.isFinite(seek)) {
          opening.master.call(() => {
            if (set) return;
            opening.master.pause();
            Promise.race([things, pause(PATIENCE_MS)]).then(goOn);
          }, undefined, LABELS.strike);
        }
        const ready = Number.isFinite(seek) ? Promise.race([things.then((built) => built?.complete), pause(SITTING_MS)]) : Promise.resolve();
        // A tab opened in the background starts its opening when it is first looked at.
        function onVisible() {
          if (document.visibilityState !== 'visible') return;
          document.removeEventListener('visibilitychange', onVisible);
          ready.then(start);
        }

        root.addEventListener('pointerdown', skip);
        // A screen reader or a voice command presses the button without a pointer.
        root.addEventListener('click', skip);
        window.addEventListener('keydown', onKey);
        window.addEventListener('wheel', skip, { passive: true });
        window.addEventListener('touchmove', skip, { passive: true });
        window.addEventListener('resize', onResize);
        if (document.visibilityState === 'visible') ready.then(start);
        else document.addEventListener('visibilitychange', onVisible);

        return () => {
          if (finished) return;
          finished = true;
          stop();
          strike();
          // Reverted: unmounted, or the motion preference changed — give the page back. In development, Strict
          // Mode reverts and re-runs at once; the new run then owns the opening, so leave the page covered.
          window.setTimeout(() => {
            if (runs !== run) return;
            release();
            delete html.dataset.opening;
            html.style.removeProperty('animation');
            root.style.clipPath = '';
            setPlan(null);
            ended();
          }, 0);
        };
      });
    },
    { scope: rootRef, dependencies: [plan] },
  );

  if (plan === null) return null;
  const { frame } = plan ?? {};

  return (
    <div ref={rootRef} className="opening no-print">
      <span className="op-first" data-op="first" aria-hidden="true" />
      <div
        className="op-stage"
        aria-hidden="true"
        style={frame && ({ '--u': `${frame.unit}px`, width: `${frame.width * frame.unit}px`, height: `${frame.height * frame.unit}px` } as CSSProperties)}
      >
        {plan && (
          <OpeningStage
            {...plan}
            copy={{ name: inChinese ? [CHINESE_NAME] : LATIN_NAME, caption: t('caption'), slugTop: t('slugTop'), slugBottom: t('slugBottom', { year: plan.year }), strip: t('strip') }}
          />
        )}
      </div>
      <button type="button" className="label-tape op-skip" aria-label={t('skip')} data-glyphs={t('skip')} />
    </div>
  );
}
