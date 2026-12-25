import type { CSSProperties, ElementType, ReactNode } from 'react';
import { hashSeed, tornClipPath, type Side } from '@/lib/collage';

// A strip of semi-transparent tape, as if holding a scrap to the wall. Decorative.
export function Tape({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span className={`tape ${className ?? ''}`} style={style} aria-hidden="true" />;
}

interface TornProps {
  children: ReactNode;
  // Any stable string; the tear pattern is derived from it.
  seed: string;
  sides?: Side[];
  depth?: number;
  as?: ElementType;
  className?: string;
  innerClassName?: string;
  style?: CSSProperties;
}

// Wraps content in a hand-torn scrap: the inner box is clipped to a jagged polygon and the outer box casts the paper's shadow
// (box-shadow would be clipped away, so it uses a drop-shadow filter instead).
export function Torn({
  children,
  seed,
  sides = ['top', 'bottom'],
  depth = 6,
  as: Tag = 'div',
  className,
  innerClassName,
  style,
}: TornProps) {
  return (
    <Tag className={`torn ${className ?? ''}`} style={style}>
      <div className={`torn-inner ${innerClassName ?? ''}`} style={{ clipPath: tornClipPath(hashSeed(seed), { sides, depth }) }}>
        {children}
      </div>
    </Tag>
  );
}

// The torn upper edge of a sheet that lies over what comes before it: two rips of one tear, so the paper's white core shows between
// them. Put it first in a positioned block with a stacking context of its own; the sheet itself is painted from `--sheet`.
export function Rip({ seed, className = '' }: { seed: string; className?: string }) {
  const tear = (part: string) => ({ clipPath: tornClipPath(hashSeed(`${seed}-${part}`), { sides: ['top'], depth: 15, teeth: 74 }) });
  return (
    <span className={`rip ${className}`} aria-hidden="true">
      <span className="rip-core" style={tear('core')} />
      <span className="rip-sheet" style={tear('sheet')} />
    </span>
  );
}

// Chinese name chop (白文印): carved cream characters on vermilion, read from top to bottom and from right to left, so the right
// column holds the surname and the left one the given name. The characters are painted, since the name stands beside it as text.
export function Seal({ chars, className }: { chars: [string, string, string]; className?: string }) {
  const [surname, first, second] = chars;
  return (
    <span className={`seal ${className ?? ''}`} lang="zh-HK" aria-hidden="true">
      <span className="seal-inner">
        <span className="seal-a" data-glyphs={surname} />
        <span className="seal-b" data-glyphs={first} />
        <span className="seal-c" data-glyphs={second} />
      </span>
    </span>
  );
}

// Embossed label-maker tape.
export function LabelTape({
  children,
  className,
  as: Tag = 'span',
}: {
  children: ReactNode;
  className?: string;
  as?: ElementType;
}) {
  return <Tag className={`label-tape ${className ?? ''}`}>{children}</Tag>;
}
