'use client';

import { useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { gsap, useGSAP, Draggable, FULL_MOTION, FINE_POINTER, prefersReducedMotion, removeDraggable } from '@/lib/gsap';
import { LEAD, type NameStrip } from '@/lib/name';
import { markReady, playOnReveal } from '@/lib/reveal';
import RansomText from './RansomText';
import Cut from './Cut';
import LeadType from './LeadType';
import { MinibusPlates } from './HongKong';
import { Seal, Torn } from './Paper';
import RockingHorse, { KICK_EVENT } from './RockingHorse';
import { PRESS_EVENT } from './press';
import useGlide, { scrollTo } from '../fx/useGlide';

// The dictionary's word for all this: what it sounds like, its part of speech, and its three meanings, the second with an example.
export interface DictionaryEntry {
  word: string;
  sound: string;
  kind: string;
  one: string;
  two: string;
  example: string;
  three: string;
}

export interface CollageHeroProps {
  label: string;
  // The whole name as readable text; the letters on the poster are painted and cut in two.
  name: string;
  // The name above and below the channel that the wedge is driven through.
  above: readonly NameStrip[];
  below: readonly NameStrip[];
  // The name chop; left out where the name itself is already set in Chinese.
  seal: [string, string, string] | null;
  title: string;
  typed: string;
  // The labels of the two ways on from the poster: down to the CV, and over to the page of projects, with that page's name.
  cue: string;
  projects: { label: string; page: string };
  dragHint: string;
  // What the owner is looking for, set like a small notice in a newspaper.
  notice: { label: string; text: string };
  entry: DictionaryEntry;
  // The sound of a hoof, printed wherever one lands.
  beat: string;
}

// An impression left by the lead type: where it met the paper, and how squarely.
interface Impression {
  key: number;
  x: number;
  y: number;
  angle: number;
}

// The paper only holds so many impressions; after that the oldest fades.
const IMPRESSIONS = 4;

// How high the papers of the ransom letters stand, in type sizes (measured).
const PAPER_HEIGHT = 1.13;

// A scrap that can be picked up: placed by its class name, and thrown out by the wedge.
function Scrap({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className={`frag frag-${name}`} data-scatter="">
      <div className="frag-drag" data-drag="" data-cursor="">
        <div className="frag-paper">
          {children}
        </div>
      </div>
    </div>
  );
}

// The landing poster, screen only: the name at full width in ransom-note letters, split in two by the page's red wedge, and a
// handful of scraps. The wedge itself is the page's background shape (`data-shape`); this only marks the channel its tip points
// down. Scrolling drives it on: the letters are thrown out of its way, the sheet is torn open, and a printer's hand as large as a
// poster reaches in and puts its finger on the CV, which slides in over the wall behind. Under reduced motion the poster simply
// stands still and scrolls away.
export default function CollageHero({ label, name, above, below, seal, title, typed, cue, projects, dragHint, notice, entry, beat }: CollageHeroProps) {
  const rootRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const [impressions, setImpressions] = useState<Impression[]>([]);

  useGSAP(
    () => {
      const root = rootRef.current;
      const pin = pinRef.current;
      if (!root || !pin) return;
      const q = gsap.utils.selector(root);
      const { random } = gsap.utils;
      const mm = gsap.matchMedia();

      mm.add(FULL_MOTION, (_ctx, safe) => {
        const halves = [
          { letters: q('[data-half="above"] [data-l]'), way: -1 },
          { letters: q('[data-half="below"] [data-l]'), way: 1 },
        ];

        const horse = q('[data-horse]')[0] as HTMLElement;
        // The horse belongs to another component, so it is only ever spoken to through an event, from a task of its own.
        const kick = (force: number) => window.setTimeout(() => horse.dispatchEvent(new CustomEvent(KICK_EVENT, { detail: force })), 0);

        // The hand taps the sheet twice: here.
        const tap = gsap
          .timeline({ paused: true, repeat: 1 })
          .to(q('.hero-hand .cut'), { x: 30, y: -22, duration: 0.2, ease: 'power2.out' })
          .to(q('.hero-hand .cut'), { x: 0, y: 0, duration: 0.11, ease: 'power3.in' });

        // Scrolling: the wedge reaches the letters on the right first, and throws each one out of the window.
        const scene = gsap.timeline({
          defaults: { ease: 'power2.in' },
          scrollTrigger: {
            trigger: root,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.45,
            invalidateOnRefresh: true,
            onUpdate: (self) => Math.abs(self.getVelocity()) > 240 && kick(1.1),
            onLeave: () => tap.restart(),
          },
        });
        for (const { letters, way } of halves) {
          gsap.set(letters, { transformPerspective: 1100 });
          scene.to(
            letters,
            {
              yPercent: () => way * random(230, 470),
              xPercent: () => random(-130, 40),
              z: () => random(80, 520),
              rotationX: () => random(-170, 170),
              rotationY: () => random(-120, 120),
              duration: 0.62,
              stagger: { each: 0.042, from: 'end' },
            },
            0,
          );
        }
        scene
          .to(q('.hero-role'), { x: -260, opacity: 0, duration: 0.4 }, 0)
          .to(
            q('[data-scatter]'),
            { x: () => random(-300, 300), y: () => window.innerHeight * random(0.95, 1.35), rotation: () => random(-150, 150), duration: 0.6, stagger: 0.03 },
            0.02,
          )
          // The horse bolts ahead of the wedge, the way it is facing.
          .to(q('.horse-stage'), { x: () => -window.innerWidth * 1.25, duration: 0.5, ease: 'power1.in' }, 0)
          // It is faded and hidden in one step. Hidden in a later one, when it is already transparent, it would never come back: GSAP takes
          // something without any opacity for hidden, and that is how it would leave it on the way up.
          .to(q('.hero-foot'), { y: 120, autoAlpha: 0, duration: 0.25 }, 0)
          .to(q('.hero-impressions'), { opacity: 0, duration: 0.25 }, 0.05)
          // The hand comes in along its own finger, from beyond the edge of the window.
          .fromTo(q('.hero-hand'), { autoAlpha: 1, xPercent: 104, yPercent: -66 }, { xPercent: 0, yPercent: 0, duration: 0.3, ease: 'power2.out' }, 0.66)
          // Nothing may linger behind the CV sheet once the poster has been cleared.
          .set(q('[data-half], .hero-scraps, .hero-press'), { autoAlpha: 0 }, 0.94);

        // Entrance: the two halves of the name start closed up, and the wedge splits them as it is driven in.
        // The name chop is pasted on. The Chinese poster has none, because the name itself stands there, and the lead type comes by itself.
        const chop = q('.frag-seal .frag-paper');
        const channel = (q('.hero-channel')[0] as HTMLElement).offsetHeight;
        gsap.set(q('[data-half="above"]'), { y: channel * 0.52 });
        gsap.set(q('[data-half="below"]'), { y: channel * -0.52 });
        gsap.set(q('.hero-role > *'), { clipPath: 'inset(-10% 100% -20% 0%)' });
        if (chop.length) gsap.set(chop, { opacity: 0, scale: 1.5, rotation: random(-26, 26) });
        gsap.set(q('.hero-foot > *'), { opacity: 0, y: 26 });
        gsap.set(q('.horse-rider'), { x: () => window.innerWidth * 0.62 });
        markReady(root);
        return playOnReveal(safe, () => {
          const entrance = gsap
            .timeline()
            .to(q('[data-half]'), { y: 0, duration: 0.95, ease: 'back.out(2.2)' }, 0.62)
            .to(q('.hero-role-title'), { clipPath: 'inset(-10% -4% -20% 0%)', duration: 0.8, ease: 'expo.out', clearProps: 'clipPath' }, 0.78)
            // The line under the title comes out of the typewriter a few letters at a time.
            .to(q('.hero-typed'), { clipPath: 'inset(-10% -4% -20% 0%)', duration: 1.1, ease: 'steps(30)', clearProps: 'clipPath' }, 1)
            .to(q('.hero-foot > *'), { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.1 }, 1.2)
            // It rides in from the right, da-da, da-da, and rocks itself to a standstill.
            .to(q('.horse-rider'), { x: 0, duration: 1.15, ease: 'power2.out' }, 0.7)
            .call(kick, [6], 0.75)
            .call(kick, [5], 1.5);
          if (chop.length) entrance.to(chop, { opacity: 1, scale: 1, rotation: 0, duration: 0.4, ease: 'power4.in' }, 0.95);
        });
      });

      // Scraps can be picked up and thrown around (fine pointers only, so touch scrolling is untouched).
      mm.add(FINE_POINTER, () => {
        const draggables = Draggable.create(q('[data-drag]'), {
          type: 'x,y',
          bounds: pin,
          inertia: !prefersReducedMotion(),
          zIndexBoost: true,
          onPress(this: Draggable) {
            gsap.to(this.target, { scale: 1.06, duration: 0.2, overwrite: 'auto' });
            this.target.classList.add('is-lifted');
          },
          onRelease(this: Draggable) {
            gsap.to(this.target, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' });
            this.target.classList.remove('is-lifted');
          },
        });
        return () => draggables.forEach(removeDraggable);
      });
      // Without full motion there is no entrance to wait for.
      markReady(root);

      // The lead type has met the paper: leave its character exactly where it stood.
      const onPress = (event: Event) => {
        const piece = event.target as HTMLElement;
        const type = piece.getBoundingClientRect();
        const paper = pin.getBoundingClientRect();
        // Whoever scrolls at that moment has the wedge throw the type about. The impression belongs where the type stands on the poster at rest.
        const thrown = (axis: 'x' | 'y') => Number(gsap.getProperty(piece.closest('[data-scatter]'), axis)) || 0;
        setImpressions((before) => [
          ...before.slice(1 - IMPRESSIONS),
          {
            key: (before.at(-1)?.key ?? 0) + 1,
            x: ((type.left + type.width / 2 - thrown('x') - paper.left) / paper.width) * 100,
            y: ((type.top + type.height / 2 - thrown('y') - paper.top) / paper.height) * 100,
            angle: random(-7, 7),
          },
        ]);
        // It then steps aside, so the impression can be read and the next one lands beside it.
        const walker = root.querySelector('.lead-walk');
        if (walker && !prefersReducedMotion()) {
          const step = Number(gsap.getProperty(walker, 'x')) > 0 ? 0 : piece.offsetWidth * 0.72;
          gsap.to(walker, { x: step, y: step ? piece.offsetHeight * -0.12 : 0, duration: 0.7, delay: 0.2, ease: 'power3.inOut' });
        }
      };
      pin.addEventListener(PRESS_EVENT, onPress);
      return () => pin.removeEventListener(PRESS_EVENT, onPress);
    },
    { scope: rootRef },
  );

  // Where the CV is read from: its buttons stand just below the header.
  const sheetPlace = () => {
    const toolbar = document.querySelector('.cv-toolbar');
    return toolbar ? scrollTo(toolbar, 18) : 0;
  };
  // Once the wedge has begun to move there is nothing to read before the CV, so the scene plays to its end by itself.
  const glide = useGlide(() => [{ from: 0, to: sheetPlace(), leave: 24, back: window.innerHeight * 0.25 }]);

  const scrollToSheet = (event: MouseEvent) => {
    event.preventDefault();
    glide(sheetPlace());
    // The keyboard and a screen reader go along, instead of being left behind on the poster.
    document.getElementById('cv-sheet')?.focus({ preventScroll: true });
  };

  // A strip of its own for the family name is larger as a whole. Where it shares one with other names, its letters are.
  const alone = ({ text, lead }: NameStrip) => lead === text.length;

  // One half of the name; its strips share the width in proportion to how wide their letters are.
  const half = (pieces: readonly NameStrip[], place: 'above' | 'below') => {
    const row = pieces.reduce((sum, piece) => sum + piece.fit * (alone(piece) ? LEAD : 1), 0);
    return (
      <div className="hero-name" data-half={place} style={{ '--row': row.toFixed(2) } as CSSProperties}>
        {pieces.map((piece) => (
          <div key={piece.text} className={`hero-strip${alone(piece) ? ' is-lead' : ''}`} style={{ '--fit': piece.fit } as CSSProperties}>
            <RansomText as="p" text={piece.text} seed={piece.seed} lead={alone(piece) ? 0 : piece.lead} className="hero-ransom" decorative />
          </div>
        ))}
      </div>
    );
  };

  // The height of all the strips one below another, as a share of the width they fill: each is as high as its largest type, plus the paper round it.
  const strips = [...above, ...below].reduce((sum, piece) => sum + (PAPER_HEIGHT * (piece.lead && !alone(piece) ? LEAD : 1)) / piece.fit, 0);

  return (
    <section ref={rootRef} className="collage-hero no-print" data-shape="wedge" aria-label={label} data-fx-hide="">
      <div ref={pinRef} className="hero-pin" data-shape-pin="" style={{ '--strips': strips.toFixed(3), '--lead': LEAD } as CSSProperties}>
        <p className="sr-only">{name}</p>
        {half(above, 'above')}
        <div className="hero-channel">
          <div className="hero-role">
            <p className="hero-role-title font-title">{title}</p>
            <p className="hero-typed">{typed}</p>
          </div>
          <span className="hero-tip" data-shape-anchor="" aria-hidden="true" />
          {/* The lead type prints here, clear of the name above it and below. */}
          <div className="hero-press" aria-hidden="true">
            <Scrap name="type">
              <div className="lead-walk">
                <LeadType />
              </div>
            </Scrap>
          </div>
        </div>
        {half(below, 'below')}

        <div className="hero-impressions" aria-hidden="true">
          {impressions.map(({ key, x, y, angle }) => (
            <span key={key} className="impression" lang="zh-HK" data-glyphs="字" style={{ left: `${x}%`, top: `${y}%`, rotate: `${angle}deg` }} />
          ))}
        </div>

        <div className="hero-scraps" aria-hidden="true">
          <div className="frag frag-horse">
            <div className="horse-stage">
              <div className="frag-drag" data-drag="" data-cursor="">
                <div className="horse-rider">
                  <RockingHorse beat={beat} />
                </div>
              </div>
            </div>
          </div>
          {seal && (
            <Scrap name="seal">
              <Seal chars={seal} />
            </Scrap>
          )}
        </div>

        <div className="hero-foot">
          <MinibusPlates projects={projects} cv={{ label: cue, onClick: scrollToSheet }} />
          <Torn as="aside" seed="notice" sides={['top', 'right', 'bottom', 'left']} depth={4} className="hero-notice">
            <p className="hero-notice-label">{notice.label}</p>
            <p>{notice.text}</p>
          </Torn>
          <Torn as="div" seed="entry" sides={['top', 'right', 'bottom', 'left']} depth={5} className="hero-entry">
            <p className="hero-entry-head">
              <b>{entry.word}</b> <span>{entry.sound}</span> <i>{entry.kind}</i>
            </p>
            <ol>
              <li>{entry.one}</li>
              <li>
                {entry.two}
                <em>{entry.example}</em>
              </li>
              <li>{entry.three}</li>
            </ol>
          </Torn>
          <p className="hero-hint">{dragHint}</p>
        </div>
      </div>
      <div className="hero-hand" aria-hidden="true">
        <Cut name="hand-down" />
      </div>
    </section>
  );
}
