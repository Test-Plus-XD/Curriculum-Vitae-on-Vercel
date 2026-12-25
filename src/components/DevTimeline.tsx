import { getLocale, getTranslations } from 'next-intl/server';
import { formatDate, formatMonth, pick } from '@/lib/i18n-text';
import type { TimelineEntry } from '@/lib/projects';
import { Flag } from './icons';
import InlineVideo from './InlineVideo';
import Scatter from './fx/Scatter';

// The entries of one calendar month, in the order they are given.
interface Month {
  key: string;
  entries: TimelineEntry[];
}

// Gathers a list that is already in date order into its months.
function byMonth(entries: TimelineEntry[]): Month[] {
  const months: Month[] = [];
  for (const entry of entries) {
    const key = entry.date.slice(0, 7);
    if (months[months.length - 1]?.key !== key) months.push({ key, entries: [] });
    months[months.length - 1].entries.push(entry);
  }
  return months;
}

// The development record, newest first, filed by month like a year of newspapers: the month stands in the margin while its
// film stills and milestone notes lie beside it in a grid.
export default async function DevTimeline({ entries }: { entries: TimelineEntry[] }) {
  const locale = await getLocale();
  const t = await getTranslations('project');
  return (
    <ol className="timeline">
      {byMonth(entries).map((month) => (
        <li key={month.key} className="timeline-month">
          <h3 className="timeline-when font-title">{formatMonth(`${month.key}-01`, locale)}</h3>
          <Scatter as="ul" className="timeline-items" variant="collage">
            {month.entries.map((entry, index) =>
              entry.type === 'milestone' ? (
                <li key={`${entry.date}-${index}`} className="timeline-note">
                  <Flag size={26} />
                  <p className="timeline-title">{pick(entry.milestone.title, locale)}</p>
                  <p className="timeline-date">
                    {entry.milestone.approximate ? `${t('approx')} ${formatMonth(entry.date, locale)}` : formatDate(entry.date, locale)}
                  </p>
                </li>
              ) : (
                <li key={`${entry.date}-${index}`} className="timeline-film">
                  <InlineVideo video={entry.video} />
                  <p className="timeline-title">{pick(entry.video.title, locale)}</p>
                  <p className="timeline-date">{formatDate(entry.date, locale)}</p>
                </li>
              ),
            )}
          </Scatter>
        </li>
      ))}
    </ol>
  );
}
