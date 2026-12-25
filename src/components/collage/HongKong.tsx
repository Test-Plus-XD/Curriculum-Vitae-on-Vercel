/// Two scraps of Hong Kong street print, drawn for this page: no operator's name, logo or livery is copied.

// Stage numbers down the two edges of the ticket; the conductor's punch has gone through one of them.
const STAGES = [1, 2, 3, 4, 5, 6, 7, 8];

/** A tram ticket: a slip of thin paper overprinted in red, with its fare stage punched out. Decorative. */
export function TramTicket() {
  return (
    <div className="tram-ticket" aria-hidden="true">
      <span className="tram-ticket-edge">{STAGES.map((stage) => <i key={stage}>{stage}</i>)}</span>
      <span className="tram-ticket-body">
        <b lang="zh-HK">電車</b>
        <small>TRAM TICKET</small>
        <strong lang="zh-HK">單程</strong>
        <small>SINGLE</small>
        <em>№ 19162026</em>
      </span>
      <span className="tram-ticket-edge">{STAGES.map((stage) => <i key={stage}>{stage + 8}</i>)}</span>
    </div>
  );
}

/**
 * The way to the CV, painted like the plate in a minibus windscreen: the destination in big red characters and, at the
 * side in blue, 有落 ("getting off"), which is what one calls out for the driver to stop. A real button with a plain label.
 */
export function MinibusPlate({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="minibus-plate" onClick={onClick}>
      <span className="minibus-side" lang="zh-HK" aria-hidden="true">
        有落
      </span>
      <span className="minibus-main" lang="zh-HK" aria-hidden="true">
        履歷
      </span>
      <span className="minibus-label">
        {label} <span aria-hidden="true">↓</span>
      </span>
    </button>
  );
}
