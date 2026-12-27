import { ArrowRight } from '@/components/icons';
import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import type { Dispatch, Exhibit, FlowStep } from '@/lib/casefile';
import { pick } from '@/lib/i18n-text';
import { LabelTape, Tape, Torn } from './collage/Paper';
import Stamp from './collage/Stamp';
import Scatter from './fx/Scatter';

/// The evidence sections of a case study. All three are server components with plain text in the DOM, so the
/// facts stay readable without JavaScript and under reduced motion; only their entrance uses `Scatter`.

// How it works: a strip of numbered frames, read like film. The black band along each frame's foot carries what is handed to
// the next one, and its arrow points the way (downwards on a phone, where the frames stack).
export async function CaseFlow({ steps }: { steps: FlowStep[] }) {
  const locale = await getLocale();
  return (
    <Scatter as="ol" className="case-flow" variant="collage">
      {steps.map((step, index) => (
        <li key={step.name.en} className="flow-step">
          <span className="flow-number font-title" aria-hidden="true" data-glyphs={index + 1} />
          <p className="flow-name">{pick(step.name, locale)}</p>
          <p className="flow-note">{pick(step.note, locale)}</p>
          <p className="flow-link">
            {step.link && index < steps.length - 1 && (
              <>
                <span>{pick(step.link, locale)}</span>
                <ArrowRight size={17} />
              </>
            )}
          </p>
        </li>
      ))}
    </Scatter>
  );
}

// Engineering stories as torn newspaper clippings, pasted out of line and stamped once across the first corner.
// The stamp sits outside `Scatter`, because the clippings' torn clip-paths would cut it off.
export async function CaseDispatches({ dispatches }: { dispatches: Dispatch[] }) {
  const locale = await getLocale();
  const t = await getTranslations('project');
  return (
    <div className="case-dispatch-wall">
      <Stamp ring={t('stampRing')} centre={t('stampCentre')} size={104} rotate={13} className="dispatch-stamp no-print" />
      <Scatter className="case-dispatches" variant="collage">
        {dispatches.map((dispatch, index) => (
          <Torn key={dispatch.title.en} as="article" seed={dispatch.title.en} depth={7} className="dispatch" innerClassName="dispatch-sheet">
            <LabelTape as="p" className="dispatch-kicker">
              {t('dispatch', { number: index + 1 })}
            </LabelTape>
            <h3 className="dispatch-title font-title">{pick(dispatch.title, locale)}</h3>
            <dl className="dispatch-body">
              <div>
                <dt>{t('problem')}</dt>
                <dd>{pick(dispatch.problem, locale)}</dd>
              </div>
              <div>
                <dt>{t('decision')}</dt>
                <dd>{pick(dispatch.decision, locale)}</dd>
              </div>
              <div>
                <dt>{t('result')}</dt>
                <dd>{pick(dispatch.result, locale)}</dd>
              </div>
            </dl>
          </Torn>
        ))}
      </Scatter>
    </div>
  );
}

// Pictures from the project, taped down at their true proportions; the first lies across the full column.
export async function CaseExhibits({ exhibits }: { exhibits: Exhibit[] }) {
  const locale = await getLocale();
  return (
    <Scatter className="case-exhibits" variant="collage">
      {exhibits.map((exhibit, index) => (
        <figure key={exhibit.src} className="exhibit">
          <Tape className={`${index % 2 ? 'tape-tr' : 'tape-tl'} no-print`} />
          <Image
            src={exhibit.src}
            alt={pick(exhibit.alt, locale)}
            width={exhibit.width}
            height={exhibit.height}
            sizes="(min-width: 1100px) 760px, 100vw"
            loading="lazy"
          />
          <figcaption>{pick(exhibit.caption, locale)}</figcaption>
        </figure>
      ))}
    </Scatter>
  );
}
