import type { CSSProperties, Ref } from 'react';
import { CUTS } from '@/lib/cuts';
import { emblemOf } from '@/lib/emblems';
import Cut from '../collage/Cut';

interface Props {
  // The project it stands for.
  id: string;
  className?: string;
  // See `Cut`: whether the picture is fetched with the page or only when it comes near the window.
  eager?: boolean | 'low';
  // Keep it out of sight until its entrance has been prepared.
  hidden?: boolean;
  ref?: Ref<HTMLDivElement>;
}

// The emblem of a project: its parts laid one over the other, on a sheet of the right proportions. The style sheet sizes and places it
// from `--emblem`, its width in hundredths of the window, and `--over`, the share of that width beyond the window's edge. It stands for
// a title that is always written beside it, so it is hidden from assistive technology.
export default function Emblem({ id, className = '', eager = false, hidden = false, ref }: Props) {
  const { parts, width, over, contour } = emblemOf(id);
  const sheet = CUTS[parts[0]];
  return (
    <div
      ref={ref}
      className={`emblem no-print ${className}`}
      style={{ '--emblem': width, '--over': over, '--contour': contour, aspectRatio: `${sheet.width} / ${sheet.height}` } as CSSProperties}
      aria-hidden="true"
      data-fx-hide={hidden ? '' : undefined}
    >
      <div className="emblem-object">
        {parts.map((part) => (
          <Cut key={part} name={part} eager={eager} />
        ))}
      </div>
    </div>
  );
}
