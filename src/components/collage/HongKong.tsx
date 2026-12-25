import type { MouseEvent } from 'react';

/// Two scraps of Hong Kong street print, drawn for this page: no operator's name, logo or livery is copied. Their lettering is
/// painted from attributes, because it is scenery and says nothing about the owner.

// Stage numbers down the two edges of the ticket; the conductor's punch has gone through one of them.
const STAGES = [1, 2, 3, 4, 5, 6, 7, 8];

// A tram ticket: a slip of thin paper overprinted in red, with its fare stage punched out. Decorative.
export function TramTicket() {
  return (
    <div className="tram-ticket" aria-hidden="true">
      <span className="tram-ticket-edge">{STAGES.map((stage) => <i key={stage} data-glyphs={stage} />)}</span>
      <span className="tram-ticket-body">
        <b lang="zh-HK" data-glyphs="電車" />
        <small data-glyphs="TRAM TICKET" />
        <strong lang="zh-HK" data-glyphs="單程" />
        <small data-glyphs="SINGLE" />
        <em data-glyphs="№ 19162026" />
      </span>
      <span className="tram-ticket-edge">{STAGES.map((stage) => <i key={stage} data-glyphs={stage + 8} />)}</span>
    </div>
  );
}

// The way to the CV, painted like the plate in a minibus windscreen: the destination in big red characters and, at the side in
// blue, 有落 ("getting off"), which is what one calls out for the driver to stop. A real link with a plain label.
export function MinibusPlate({ label, href, onClick }: { label: string; href: string; onClick: (event: MouseEvent) => void }) {
  return (
    <a href={href} className="minibus-plate" onClick={onClick}>
      <span className="minibus-side" lang="zh-HK" aria-hidden="true" data-glyphs="有落" />
      <span className="minibus-main" lang="zh-HK" aria-hidden="true" data-glyphs="履歷" />
      <span className="minibus-label">
        {label} <span aria-hidden="true" data-glyphs="↓" />
      </span>
    </a>
  );
}
