import { ArrowUpRight } from '@/components/icons';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PROFILE, CONTACTS, getAge } from '@/lib/profile';
import { PROGRAMME, SEMESTERS } from '@/lib/education';
import { COUNTS, WISH } from '@/lib/glance';
import { SKILL_GROUPS, EXPERIENCE, LANGUAGES, CERTIFICATION, ACHIEVEMENTS } from '@/lib/cv';
import { FEATURED_IDS, getProject, type Project } from '@/lib/projects';
import { pick } from '@/lib/i18n-text';
import { alternates } from '@/lib/seo';
import { cvData } from '@/lib/structured-data';
import CvSection from '@/components/CvSection';
import PrintButton from '@/components/PrintButton';
import TransitionLink from '@/components/transition/TransitionLink';
import DadaTypography from '@/components/fx/DadaTypography';
import Scatter from '@/components/fx/Scatter';
import SheetIntro from '@/components/SheetIntro';
import StructuredData from '@/components/StructuredData';
import CollageHero from '@/components/collage/CollageHero';
import CutUpPoem from '@/components/collage/CutUpPoem';
import Stamp from '@/components/collage/Stamp';
import { Tape } from '@/components/collage/Paper';

// The age is derived from the current date, so regenerate the page daily.
export const revalidate = 86400;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: { absolute: t('cvTitle') }, description: t('cvDescription', { cgpa: PROGRAMME.cgpa, projects: COUNTS.projects, videos: COUNTS.videos }), alternates: alternates(locale, '') };
}

export default async function CvPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const currentYear = new Intl.DateTimeFormat('en-HK', { timeZone: 'Asia/Hong_Kong', year: 'numeric' }).format(new Date());
  const t = await getTranslations('cv');
  const tn = await getTranslations('transition');
  const th = await getTranslations('hero');
  const tc = await getTranslations('cutup');
  const L = (text: { en: string; zh: string }) => pick(text, locale);
  const featured = FEATURED_IDS.map(getProject).filter(Boolean) as Project[];
  const finalSemester = SEMESTERS[SEMESTERS.length - 1];
  // Paper carries the telephone number and the screen carries Discord; every other line of contact is on both.
  const sheetContacts = [
    { kind: 'email', media: '' },
    { kind: 'phone', media: 'print-row' },
    { kind: 'discord', media: 'screen-row' },
    { kind: 'github', media: '' },
    { kind: 'linkedin', media: '' },
  ] as const;

  const upper = (text: string) => (locale === 'zh-hk' ? text : text.toUpperCase());
  // The landing poster: the name in the page's own language, the plain facts, what he is looking for and what the dictionary says.
  const inChinese = locale === 'zh-hk';
  // `fit` is each strip's width in its own type size (measured), and `seed` picks which papers it is cut from.
  const latinName = [
    { text: 'NG YU', fit: 4.3, seed: 41 },
    { text: 'HAM', fit: 3.2, seed: 314 },
    { text: 'BALDWIN', fit: 6.6, seed: 4617 },
  ];
  const hero = {
    label: th('label'),
    name: `${PROFILE.name.en} ${PROFILE.name.zh}`,
    above: inChinese ? [{ text: PROFILE.name.zh, fit: 3.6, seed: 495 }] : latinName.slice(0, 2),
    below: inChinese ? [{ text: 'NG YU HAM', fit: 7.7, seed: 41 }, latinName[2]] : latinName.slice(2),
    seal: inChinese ? null : (['吳', '宇', '涵'] as [string, string, string]),
    title: L(PROFILE.title),
    typed: th('typed', { descriptor: L(PROFILE.descriptor), cgpa: PROGRAMME.cgpa.toFixed(1) }),
    cue: th('cue'),
    projects: { label: th('cueProjects'), page: tn('projects') },
    dragHint: th('drag'),
    notice: { label: th('notice'), text: L(WISH.sentence) },
    entry: {
      word: th('entry.word'),
      sound: th('entry.sound'),
      kind: th('entry.kind'),
      one: th('entry.one'),
      // English puts a space between the meaning and its example, Chinese does not.
      two: th('entry.two') + (inChinese ? '' : ' '),
      example: th('entry.example'),
      three: th('entry.three'),
    },
    beat: th('beat'),
  };

  return (
    <>
      <StructuredData data={cvData(locale)} />
      <CollageHero {...hero} />
      <div className="page page-cv">
        <div className="cv-toolbar no-print">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            {`${t('document')} · ${currentYear}`}
          </p>
          <PrintButton />
        </div>

        <SheetIntro>
          <Tape className="tape-tl sheet-tape no-print" />
          <Tape className="tape-tr sheet-tape no-print" />
          <article className="cv-sheet" id="cv-sheet" tabIndex={-1}>
            <span className="sheet-mark sheet-mark-tl no-print" aria-hidden="true" />
            <span className="sheet-mark sheet-mark-tr no-print" aria-hidden="true" />
            <span className="sheet-mark sheet-mark-bl no-print" aria-hidden="true" />
            <span className="sheet-mark sheet-mark-br no-print" aria-hidden="true" />
            <span className="sheet-stamp no-print" aria-hidden="true">
              <Stamp ring={th('sheetRing')} centre={currentYear} sub={upper(th('numGrad'))} size={118} rotate={0} slam={false} />
            </span>

            <header className="cv-head" data-sheet-part="">
              <div className="cv-identity">
                <p className="cv-doc-label">
                  {t('document')}
                </p>
                <DadaTypography as="h1" text={PROFILE.name.en} className="cv-name font-title" colorShift intensity={0.8} />
                <p className="cv-name-zh" lang="zh-HK">
                  {PROFILE.name.zh}
                </p>
                <p className="cv-role">{L(PROFILE.title)}</p>
                <p className="cv-descriptor">{L(PROFILE.descriptor)}</p>
              </div>
              <dl className="cv-contact">
                <div className="cv-contact-row">
                  <dt>
                    {t('labels.seeking')}
                  </dt>
                  <dd>{L(WISH.short)}</dd>
                </div>
                {sheetContacts.map(({ kind, media }) => {
                  const contact = CONTACTS.find((entry) => entry.kind === kind)!;
                  // On paper a link has to be spelled out, so the printed form puts the site's address before the name.
                  const prefix = contact.print.endsWith(contact.label) ? contact.print.slice(0, -contact.label.length) : '';
                  const external = contact.href.startsWith('http');
                  return (
                    <div key={kind} className={`cv-contact-row ${media}`}>
                      <dt>{t(`labels.${kind}`)}</dt>
                      <dd>
                        <a href={contact.href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                          {prefix && kind !== 'discord' && <span className="print-only">{prefix}</span>}
                          {contact.label}
                        </a>
                      </dd>
                    </div>
                  );
                })}
                <div className="cv-contact-row">
                  <dt>
                    {t('labels.location')}
                  </dt>
                  <dd>{L(PROFILE.location)}</dd>
                </div>
                <div className="cv-contact-row">
                  <dt>
                    {t('labels.age')}
                  </dt>
                  <dd>{t('age', { age: getAge() })}</dd>
                </div>
              </dl>
            </header>

            <div className="cv-columns">
              <Scatter variant="rise" className="cv-main" stagger={0.1}>
                <CvSection title={t('profile')}>
                  <div className="cv-summary">
                    {PROFILE.summary.map((p, i) => (
                      <p key={i}>{L(p)}</p>
                    ))}
                  </div>
                </CvSection>

                <CvSection title={t('education')}>
                  <div className="cv-entry">
                    <div className="cv-entry-head">
                      <h3 className="cv-entry-title">
                        {L(PROGRAMME.title)}
                      </h3>
                      <span className="cv-entry-period">{L(PROGRAMME.period)}</span>
                    </div>
                    <p className="cv-entry-org">
                      {`${L(PROGRAMME.institution)} · QF ${PROGRAMME.qfLevel} · ${PROGRAMME.code}`}
                    </p>
                    <ul className="cv-figures">
                      <li>
                        <span className="cv-figure font-title">{PROGRAMME.cgpa.toFixed(1)}</span>{' '}
                        <span className="cv-figure-label">{t('cgpa')}</span>
                      </li>
                      <li>
                        <span className="cv-figure font-title">{PROGRAMME.finalTermGpa.toFixed(1)}</span>{' '}
                        <span className="cv-figure-label">{t('termGpa')}</span>
                      </li>
                      <li>
                        <span className="cv-figure-text">{L(PROGRAMME.graduated)}</span>
                      </li>
                    </ul>
                    <p className="cv-final-label">
                      {t('finalSemester')}
                    </p>
                    <ul className="cv-grades">
                      {finalSemester.courses.map((c) => (
                        <li key={c.code}>
                          <span>{L(c.name)}</span> <span className="cv-grade">{c.grade}</span>
                        </li>
                      ))}
                    </ul>
                    <TransitionLink href="/education" label={tn('education')} className="cv-more no-print">
                      {t('fullRecord')} <ArrowUpRight size={14} aria-hidden="true" />
                    </TransitionLink>
                  </div>
                </CvSection>

                <CvSection title={t('featured')}>
                  {featured.map((p) => (
                    <div key={p.id} className="cv-entry">
                      <div className="cv-entry-head">
                        <h3 className="cv-entry-title">
                          <TransitionLink href={`/projects/${p.id}`} label={L(p.title)}>
                            {L(p.title)}
                          </TransitionLink>
                        </h3>
                        <span className="cv-entry-period">{L(p.tagline)}</span>
                      </div>
                      <p>{L(p.summary)}</p>
                      {p.tech.length > 0 && <p className="cv-tech">{p.tech.slice(0, 7).join(' · ')}</p>}
                    </div>
                  ))}
                  <TransitionLink href="/projects" label={tn('projects')} className="cv-more no-print">
                    {t('allProjects')} <ArrowUpRight size={14} aria-hidden="true" />
                  </TransitionLink>
                </CvSection>

                <CvSection title={t('experience')}>
                  {EXPERIENCE.map((e) => (
                    <div key={e.id} className="cv-entry">
                      <div className="cv-entry-head">
                        <h3 className="cv-entry-title">
                          {L(e.role)}
                        </h3>
                        <span className="cv-entry-period">{L(e.period)}</span>
                      </div>
                      <p className="cv-entry-org">
                        {L(e.organisation)}
                      </p>
                      <ul className="cv-bullets">
                        {e.points.map((pt, i) => (
                          <li key={i}>{L(pt)}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </CvSection>
              </Scatter>

              <Scatter variant="rise" className="cv-side" stagger={0.1}>
                <CvSection title={t('skills')}>
                  <div className="cv-skills">
                    {SKILL_GROUPS.map((g) => (
                      <div key={g.id} className="cv-skill-group">
                        <h3 className="cv-skill-label">
                        {L(g.label)}
                      </h3>
                        <p className="cv-skill-items">{g.items.map((i) => L(i)).join(' · ')}</p>
                      </div>
                    ))}
                  </div>
                </CvSection>

                <CvSection title={t('languages')}>
                  <ul className="cv-langs">
                    {LANGUAGES.map((l) => (
                      <li key={l.name.en}>
                        <span className="cv-lang-name">{L(l.name)}</span> <span className="cv-lang-level">{L(l.level)}</span>
                      </li>
                    ))}
                  </ul>
                </CvSection>

                <CvSection title={t('certification')}>
                  <p className="cv-cert">
                    <span className="cv-lang-name">{L(CERTIFICATION.name)}</span>{' '}
                    <span className="cv-cert-result font-title">{L(CERTIFICATION.result)}</span>
                  </p>
                </CvSection>

                <CvSection title={t('achievements')}>
                  <ul className="cv-achievements">
                    {ACHIEVEMENTS.map((a) => (
                      <li key={a.id}>
                        <p className="cv-ach-title">
                          {L(a.title)} <span className="cv-ach-year">{a.year}</span>
                        </p>
                        <p className="cv-ach-award">
                          {L(a.award)}
                        </p>
                        <p className="cv-ach-detail">{L(a.detail)}</p>
                      </li>
                    ))}
                  </ul>
                </CvSection>
              </Scatter>
            </div>
          </article>
        </SheetIntro>

        <CutUpPoem
          text={PROFILE.summary.map((p) => L(p)).join(' ')}
          title={tc('title')}
          hint={tc('hint')}
          shake={tc('shake')}
          restore={tc('restore')}
          credit={tc('credit')}
          resultLabel={tc('result')}
        />
      </div>
    </>
  );
}
