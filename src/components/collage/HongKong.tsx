import type { MouseEvent } from 'react';
import { useYesterday } from '@/lib/useYesterday';
import { ArrowRight } from '../icons';
import TransitionLink from '../transition/TransitionLink';

/// Scraps of Hong Kong street print, drawn for this page: no operator's name, logo or livery is copied. Their lettering is
/// painted from attributes, because it is scenery and says nothing about the owner.

// Stage numbers down the two edges of the ticket; the conductor's punch has gone through one of them.
const STAGES = [1, 2, 3, 4, 5, 6, 7, 8];
// The ticket's size in the style sheet, and where the punch has gone through it, in design pixels.
const TICKET = { width: 124, height: 196 };
const PUNCH = { x: 116, y: 118, radius: 8 };
// The outline of the ticket and then that of the hole, twenty short cuts that pass for a circle. A mask with a gradient would do the same, but
// the first one on a tilted sheet holds the whole page up for more than a second.
const HOLE = Array.from({ length: 21 }, (_, cut) => {
  const angle = (cut / 20) * Math.PI * 2;
  const share = (value: number, whole: number) => `${((value / whole) * 100).toFixed(2)}%`;
  return `${share(PUNCH.x + PUNCH.radius * Math.cos(angle), TICKET.width)} ${share(PUNCH.y + PUNCH.radius * Math.sin(angle), TICKET.height)}`;
});
const PUNCHED = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${HOLE.join(', ')})`;

// A bus ticket: a slip of thin paper overprinted in red, with its fare stage punched out. Its number is made of the year in which Dada was born and
// the present one. Decorative.
export function BusTicket() {
  const year = useYesterday('').slice(0, 4);
  return (
    <div className="bus-ticket" aria-hidden="true" style={{ clipPath: PUNCHED }}>
      <span className="bus-ticket-edge">{STAGES.map((stage) => <i key={stage} data-glyphs={stage} />)}</span>
      <span className="bus-ticket-body">
        <b lang="zh-HK" data-glyphs="巴士" />
        <small data-glyphs="BUS TICKET" />
        <strong lang="zh-HK" data-glyphs="單程" />
        <small data-glyphs="SINGLE" />
        <em data-glyphs={`№ 1916${year}`} />
      </span>
      <span className="bus-ticket-edge">{STAGES.map((stage) => <i key={stage} data-glyphs={stage + 8} />)}</span>
    </div>
  );
}

// What is painted on a minibus plate: the destination in big characters, the driver's cue at the side, and a plain label underneath, which is
// the only part that is text.
function Painted({ main, side, label }: { main: string; side: string; label: string }) {
  return (
    <>
      <span className="minibus-side" lang="zh-HK" aria-hidden="true" data-glyphs={side} />
      <span className="minibus-main" lang="zh-HK" aria-hidden="true" data-glyphs={main} />
      <span className="minibus-label">
        {label} <ArrowRight className="minibus-arrow" />
      </span>
    </>
  );
}

// The two ways on from the poster, painted like the plates in a minibus windscreen. The projects have the red board of an express, with 直達
// ("direct to") at its side, because a visitor to a portfolio may never look up at the navigation. The CV lies on this very page, so its plate
// says 有落 ("getting off"), which is what one calls out for the driver to stop. Both are real links.
export function MinibusPlates({ projects, cv }: { projects: { label: string; page: string }; cv: { label: string; onClick: (event: MouseEvent) => void } }) {
  return (
    <div className="minibus-plates">
      <TransitionLink href="/projects" label={projects.page} className="minibus-plate is-express">
        <Painted main="項目" side="直達" label={projects.label} />
      </TransitionLink>
      <a href="#cv-sheet" className="minibus-plate" onClick={cv.onClick}>
        <Painted main="履歷" side="有落" label={cv.label} />
      </a>
    </div>
  );
}
