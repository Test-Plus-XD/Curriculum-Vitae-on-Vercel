import type { CSSProperties } from 'react';
import { ransomGlyphs, type RansomGlyph } from '@/lib/collage';
import type { NameStrip } from '@/lib/name';
import { SLAB, TOWN, holeArt, posterArt, sunArt, type Scrap, type Stroke, type Twin } from './art';
import type { Collage, Frame, Passage, Poster } from './layout';
import type { Saying } from './sayings';

export interface OpeningCopy {
  // The name, as the strips that it is pasted together from, and in one piece.
  name: readonly NameStrip[];
  caption: string;
  slugTop: string;
  slugBottom: string;
  strip: string;
}

interface PaperProps {
  scrap: Scrap;
  // Its ink.
  ink: 'ink' | 'red' | 'ridge' | 'far';
  shadow?: boolean;
}

// A torn scrap that lies on the sheet: a thin shadow, the white core of the paper along the tear, and the printed face. All of it is flat ink,
// because gradients and filters on torn shapes would hold up a first visit.
function Paper({ scrap, ink, shadow = true }: PaperProps) {
  return (
    <>
      {shadow && <path d={scrap.core} className="op-shadow" transform="translate(5 7)" />}
      <path d={scrap.core} className="op-core" />
      <path d={scrap.face} className={`op-${ink}`} />
    </>
  );
}

// A shape of the poster in both of its states: clean ink while the picture is flat, and a torn scrap from the blow on (`data-depth`).
function Shape({ twin, ink }: { twin: Twin; ink: 'ink' | 'red' }) {
  return (
    <>
      <path d={twin.clean} className={`op-clean op-${ink}`} />
      <g className="op-torn">
        <Paper scrap={twin} ink={ink} />
      </g>
    </>
  );
}

// Lines of one kind, each as thick and as broken as it says.
function Strokes({ lines, className }: { lines: readonly Stroke[]; className: string }) {
  return lines.map(({ d, width, dash }) => <path key={d} d={d} className={className} strokeWidth={width} strokeDasharray={dash} />);
}

// Several scraps in one ink, without shadows: houses that stand close together.
function Papers({ scraps, ink }: { scraps: readonly Scrap[]; ink: PaperProps['ink'] }) {
  return scraps.map((scrap) => <Paper key={scrap.face} scrap={scrap} ink={ink} shadow={false} />);
}

// The name in the same scraps as on the landing poster, on one line or with its last strip on a line of its own. The family name leads: its letters are
// the largest. All of them are painted from an attribute, so they are never among the words of the page.
function Name({ strips, lines }: { strips: readonly NameStrip[]; lines: number }) {
  const cut = ({ text, seed, lead }: NameStrip) => {
    const groups: RansomGlyph[][] = [[]];
    ransomGlyphs(text, seed).forEach((glyph, index) => {
      if (glyph.space) groups.push([]);
      else if (index === lead && index) groups.push([glyph]);
      else groups[groups.length - 1].push(glyph);
    });
    return groups.map((letters, index) => ({ letters, leads: lead > 0 && index === 0, joined: lead > 0 && index === 1 && !text.includes(' ') }));
  };
  const rows = lines > 1 ? [strips.slice(0, -1), strips.slice(-1)] : [strips];
  return rows.map((row, index) => (
    <span key={index} className="op-row" data-op="row">
      {row.flatMap(cut).map(({ letters, leads, joined }, place) => (
        <span key={place} className={`op-word${leads ? ' is-lead' : ''}${joined ? ' is-joined' : ''}`}>
          {letters.map((glyph, letter) => (
            <span
              key={letter}
              className={`ransom-l ransom-${glyph.paper} ransom-f-${glyph.font}`}
              data-op="letter"
              data-glyphs={glyph.char}
              data-turn={glyph.rotate * 0.45}
              data-size={1 + (glyph.scale - 1) * 0.5}
            />
          ))}
        </span>
      ))}
    </span>
  ));
}

// Chinese letters are heavy in another face than the others.
const isHan = (text: string) => /\p{Script=Han}/u.test(text);

interface Props {
  copy: OpeningCopy;
  saying: Saying;
  frame: Frame;
  poster: Poster;
  passage: Passage;
  collage: Collage;
}

// The opening's paper, laid out for one window: the poster (sheet A), the black slab that the camera passes, with giant lettering, and the collage
// (sheet B) with the row of houses that stands before the hand; and the rim of the ribbon. The solid things come on one canvas, over the sheets and
// the slab, and under the lettering and that row of houses. It is made in the browser and only where the opening plays, so no other page and no
// reader of the HTML carries any of it. Everything is hidden at first (`data-hide`), and the timeline shows it. Decorative throughout: the caller
// wraps it in an aria-hidden stage.
export default function OpeningStage({ copy, saying, frame, poster, passage, collage }: Props) {
  const art = posterArt(frame, poster);
  const view = `0 0 ${frame.width} ${frame.height}`;
  const { ball, bar, name, slug } = poster;
  const { slab, stop, head, rows } = passage;
  const { sun, hole, town, title, label } = collage;
  const gap = holeArt(hole.r);
  const middle = `translate(${ball.x} ${ball.y})`;
  const shore = `translate(${town.x} ${town.y}) scale(${town.size})`;
  const edge = frame.tall ? 'up' : 'across';
  // Places and sizes in units of the layout, which the style sheet turns into pixels.
  const units = (values: Record<string, number>) => Object.fromEntries(Object.entries(values).map(([key, value]) => [`--${key}`, value])) as CSSProperties;

  return (
    <>
      {/* Sheet A: the poster. */}
      <div className="op-paper" data-sheet="a" data-op="paper" />
      <svg className="op-art" data-sheet="a" viewBox={view} aria-hidden="true" focusable="false">
        <g transform={middle}>
          {/* The alphabet: one shape after another, hard cuts. */}
          <path d={art.disc} className="op-ink" data-op="disc" data-hide="" />
          <path d={art.dot} className="op-red" data-op="dot" data-hide="" />
          <path d={art.line} className="op-red" data-op="line" data-hide="" />
          <path d={art.bead} className="op-ink" data-op="bead" data-hide="" />
          <path d={art.triangle} className="op-ink" data-op="triangle" data-hide="" />
          <path d={art.square} className="op-red" data-op="square" data-hide="" />
          {/* The instrument, which the solid one replaces. Where that cannot come it stays, as paper. */}
          <g data-op="flat" data-hide="">
            <g data-op="flat-ring">
              <Shape twin={art.ring} ink="ink" />
            </g>
            {art.hoops.map((radius) => (
              <circle key={radius} r={radius} className="op-hoop" data-op="flat-hoop" />
            ))}
            <g data-op="flat-ball">
              <Shape twin={art.ball} ink="red" />
            </g>
          </g>
          <g transform={`rotate(${art.wedgeTurn})`}>
            <g data-op="wedge" data-hide="">
              <Shape twin={art.wedge} ink="ink" />
              <path d={art.nib} className="op-nib" data-op="nib" />
            </g>
          </g>
        </g>
        <g transform={`translate(${bar.x} ${bar.y})`}>
          <g data-op="bar" data-hide="">
            <Shape twin={art.bar} ink="ink" />
          </g>
        </g>
      </svg>
      <div className="op-type" data-sheet="a">
        <div className="op-name" data-op="name" style={units({ x: name.x, y: name.y })} aria-hidden="true">
          <Name strips={copy.name} lines={name.lines} />
        </div>
        <div className={`op-slug is-${slug.anchor}`} data-op="slug" data-hide="" style={units({ x: slug.anchor === 'end' ? frame.width - slug.x : slug.x, y: slug.y, size: slug.size })}>
          <span data-glyphs={copy.slugTop} />
          <span data-glyphs={copy.slugBottom} />
        </div>
      </div>

      {/* Sheet B: the sun behind Lion Rock, with what is torn out of it, and two strips of lettering. */}
      <div className="op-paper" data-sheet="b" data-hide="" />
      <svg className="op-art" data-sheet="b" data-hide="" viewBox={view} aria-hidden="true" focusable="false">
        <g transform={`translate(${sun.x} ${sun.y})`}>
          <g data-op="sun">
            <Paper scrap={sunArt(sun.r)} ink="red" />
          </g>
        </g>
        {/* What Sputnik leaves behind when it is torn out of the sun. */}
        <g transform={`translate(${hole.x} ${hole.y})`}>
          <path d={gap.cracks} className="op-crack" data-op="crack" data-hide="" />
          <g data-op="hole" data-hide="">
            <path d={gap.flaps} className="op-shadow" transform="translate(7 10)" />
            <path d={gap.flaps} className="op-core" />
            <path d={gap.folds} className="op-fold" />
            <path d={gap.face} className="op-ink" />
          </g>
        </g>
        <g transform={shore}>
          <Paper scrap={TOWN.ridge} ink="ridge" shadow={false} />
          <Papers scraps={TOWN.far} ink="far" />
        </g>
      </svg>
      <div className="op-type" data-sheet="b" data-hide="">
        <div className={`op-strip op-strip-title${isHan(saying.word) ? ' is-han' : ''}`} style={units({ x: title.x, width: title.width, top: title.top })}>
          <span data-op="sign" data-glyphs={`${saying.word}·${saying.then}`} />
        </div>
        <div className="op-strip op-strip-label" style={units({ x: label.x, width: label.width, top: label.top })}>
          <span data-op="label" data-long={`${copy.caption} · ${copy.strip}`} data-short={copy.caption} />
        </div>
      </div>

      {/* The lamp over the sheet: light in the middle, and dusk around it. */}
      <div className="op-lamp" data-op="lamp" data-hide="" />

      {/* The slab between the two sheets, and on it a print of the head for whoever cannot have the solid one. */}
      <div className={`op-type op-slab is-${edge}`} data-sheet="slab" data-hide="" style={units({ from: slab.from - stop, length: slab.to - slab.from })}>
        <div className="op-slab-core" style={{ clipPath: SLAB.core[edge] }} />
        <div className="op-slab-ink" style={{ clipPath: SLAB.ink[edge] }} />
        {/* eslint-disable-next-line @next/next/no-img-element -- a baked print, fetched only where the head cannot come */}
        <img className="op-bust" data-op="bust" data-hide="" style={units({ x: head.x, y: head.y, head: head.height })} alt="" draggable={false} decoding="async" />
      </div>

      {/* The solid things (three.js), once they are there, or a print of the hand. */}
      <div className="op-set" data-op="set" />
      {/* eslint-disable-next-line @next/next/no-img-element -- a baked print, fetched only where the hand cannot come */}
      <img className="op-print" data-op="print" data-hide="" style={units({ x: collage.world.x, y: collage.world.y, hand: collage.hand })} alt="" draggable={false} decoding="async" />

      {/* The giant lettering, before the head. */}
      <div className="op-type" data-sheet="lettering" data-hide="">
        {[saying.word, saying.then].slice(0, rows).map((words) => (
          <span key={words} className={`op-giant${isHan(words) ? ' is-han' : ''}`} data-op="giant" data-glyphs={words} />
        ))}
      </div>

      {/* The shore, before the arm. */}
      <svg className="op-art" data-sheet="front" data-hide="" viewBox={view} aria-hidden="true" focusable="false">
        <g transform={shore}>
          <g data-op="town">
            <Papers scraps={TOWN.near} ink="ink" />
            <Strokes lines={TOWN.scratches} className="op-scratch" />
            <Papers scraps={TOWN.railway.pillars} ink="ink" />
            <g data-op="train">
              <Papers scraps={TOWN.railway.cars} ink="red" />
              <Strokes lines={[TOWN.railway.panes]} className="op-scratch" />
            </g>
            <Paper scrap={TOWN.railway.deck} ink="ink" shadow={false} />
            <Papers scraps={TOWN.bales} ink="ink" />
            <Strokes lines={TOWN.masts} className="op-mast" />
            <Paper scrap={TOWN.quay} ink="ink" shadow={false} />
          </g>
        </g>
      </svg>

      {/* The ribbon's paper rim (the window itself is the overlay's clip-path). */}
      <svg className="op-rim" data-op="rim" aria-hidden="true" focusable="false">
        <path data-op="rim-a" className="op-red" />
        <path data-op="rim-b" className="op-ink" />
      </svg>

      {/* Sputnik where there is no solid one: a printed ball with four swept-back rods. */}
      <svg className="op-sputnik" data-op="sputnik" data-hide="" style={units({ ball: collage.world.ball })} viewBox="-60 -30 90 60" aria-hidden="true" focusable="false">
        <path d="M-4 -6L-56 -22M-4 -2L-58 -8M-4 2L-58 8M-4 6L-56 22" className="op-mast" data-op="rods" strokeWidth="2.6" />
        <circle r="14" className="op-ball" />
      </svg>
    </>
  );
}
