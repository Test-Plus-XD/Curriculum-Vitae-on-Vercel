import type { CSSProperties } from 'react';
import { CUTS, type CutName } from '@/lib/cuts';

interface CutProps {
  name: CutName;
  className?: string;
  style?: CSSProperties;
  // Fetch it with the page instead of when it comes near the window: for cuts that are on show at once.
  eager?: boolean;
}

// One printer's cut. It stands for a word that is always written beside it, so it is hidden from assistive technology. The style
// sheet scales it from `--cut`, its width in CSS pixels at full size.
export default function Cut({ name, className = '', style, eager = false }: CutProps) {
  const { file, width, height } = CUTS[name];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a prepared print; resampling would turn its halftone into moiré
    <img
      src={`/images/${file}`}
      width={width}
      height={height}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`cut cut-${name} ${className}`}
      style={{ '--cut': width / 2, ...style } as CSSProperties}
    />
  );
}
