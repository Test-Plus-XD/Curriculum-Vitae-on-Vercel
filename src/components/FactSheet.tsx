import type { CSSProperties } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';
import { pick } from '@/lib/i18n-text';
import type { Highlight } from '@/lib/projects';
import Counter from './fx/Counter';

// How many characters a figure takes once it is written out, with its thousands separators and its suffix.
const written = (fact: Highlight) => fact.value.toLocaleString('en-GB', { minimumFractionDigits: fact.decimals ?? 0 }).length + (fact.suffix?.length ?? 0);

// A project's measured facts as two fields of colour that meet on a slant: the first fact fills the red one, as large as its
// own digits allow, and the rest stand in the black one. The order in the data therefore matters, so each case file puts its
// strongest figure first. Figures stay real text.
export default async function FactSheet({ facts }: { facts: Highlight[] }) {
  const locale = await getLocale();
  const t = await getTranslations('project');
  const [lead, ...rest] = facts;
  return (
    <section className={`fact-sheet ${rest.length === 0 ? 'is-single' : ''}`} aria-label={t('byNumbers')}>
      <p className="fact-lead" style={{ '--digits': written(lead) } as CSSProperties}>
        <Counter value={lead.value} decimals={lead.decimals} suffix={lead.suffix} className="fact-lead-value font-title" />{' '}
        <span className="fact-lead-label">{pick(lead.label, locale)}</span>
      </p>
      {rest.length > 0 && (
        <ul className="fact-ledger">
          {rest.map((fact) => (
            <li key={fact.label.en}>
              <Counter value={fact.value} decimals={fact.decimals} suffix={fact.suffix} className="fact-figure font-title" />{' '}
              <span className="fact-label">{pick(fact.label, locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
