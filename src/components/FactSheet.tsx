import type { CSSProperties } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';
import { pick } from '@/lib/i18n-text';
import type { Highlight } from '@/lib/projects';
import Counter from './fx/Counter';

// A project's measured facts as one low strip: the first in red on newsprint, the rest on a black field torn over its edge, and all of
// them in the same modest size, because they are evidence and not an advertisement. Figures stay real text.
export default async function FactSheet({ facts }: { facts: Highlight[] }) {
  const locale = await getLocale();
  const t = await getTranslations('project');
  const [lead, ...rest] = facts;
  return (
    <section className={`fact-sheet ${rest.length === 0 ? 'is-single' : ''}`} aria-label={t('byNumbers')} style={{ '--facts': facts.length } as CSSProperties}>
      <p className="fact-lead">
        <Counter value={lead.value} decimals={lead.decimals} suffix={lead.suffix} className="fact-figure font-title" />{' '}
        <span className="fact-label">{pick(lead.label, locale)}</span>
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
