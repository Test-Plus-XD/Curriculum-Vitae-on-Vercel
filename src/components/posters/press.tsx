import type { ReactNode } from 'react';

/// Shared press furniture for the repository posters. A poster is a hand-drawn Constructivist print that gives
/// a glimpse of a repository with no recorded video. Its colours are the tokens of the style sheet, because the papers
/// are dimmed at night. No poster may use `id`, `<defs>`, patterns or gradients: the gazette's page
/// turn copies pages with their ids dropped, so any `url(#…)` reference would lose its target mid-turn.
/// The words printed on a poster are `Label`s, which only the browser draws. Every poster is a client component for the same
/// reason: as a server component it would send those words inside the page as data.

export const WIDTH = 640;
export const HEIGHT = 360;
// The papers and inks of a print. `paper` is a ground; what is lettered on black or on red takes `pale`, which stays bright at night.
export const PRESS = {
  paper: 'var(--scrap)',
  newsprint: 'var(--newsprint)',
  kraft: 'var(--kraft)',
  pale: 'var(--pale)',
  red: 'var(--vermilion)',
  deep: '#8f0000',
  ink: 'var(--ink-black)',
} as const;

// The sheet every poster prints on: a 16:9 SVG. `label` says in full sentences what the poster shows. It is real text kept off
// the screen, and the drawing itself is hidden from assistive technology, for the reasons given in the abstracts' stage.
export function PosterSheet({ label, ground = PRESS.paper, children }: { label: string; ground?: string; children: ReactNode }) {
  return (
    <>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="repo-poster" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <rect width={WIDTH} height={HEIGHT} fill={ground} />
        {children}
      </svg>
      <p className="sr-only">{label}</p>
    </>
  );
}

// A 45° halftone field of dots shrinking across its width, drawn as real circles so it needs no pattern.
// `step` is the screen pitch in viewBox units; keep the field small, as every dot is a DOM node.
export function HalftoneField({ x, y, columns, rows, step = 12, fill = PRESS.ink }: { x: number; y: number; columns: number; rows: number; step?: number; fill?: string }) {
  const dots: ReactNode[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const radius = (step / 2.2) * (1 - column / columns);
      if (radius < 0.5) continue;
      dots.push(<circle key={`${row}-${column}`} cx={x + column * step + (row % 2) * (step / 2)} cy={y + row * step} r={radius} fill={fill} />);
    }
  }
  return <g aria-hidden="true">{dots}</g>;
}
