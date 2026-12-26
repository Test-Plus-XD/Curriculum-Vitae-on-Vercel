import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PROGRAMME, SEMESTERS, ALL_COURSES } from '@/lib/education';
import { pick } from '@/lib/i18n-text';
import { alternates } from '@/lib/seo';
import { educationData } from '@/lib/structured-data';
import { CLEAN_SHEET } from '@/lib/theme-colour';
import DadaTypography from '@/components/fx/DadaTypography';
import GlitchRevealText from '@/components/fx/GlitchRevealText';
import RevealHeading from '@/components/fx/RevealHeading';
import Counter from '@/components/fx/Counter';
import Scramble from '@/components/fx/Scramble';
import CourseTower from '@/components/CourseTower';
import SemesterTrack from '@/components/SemesterTrack';
import StructuredData from '@/components/StructuredData';
import ReadymadeFigure from '@/components/readymade/ReadymadeFigure';

// The year in the footer is derived from the current date, so regenerate the page daily.
export const revalidate = 86400;
export const viewport = CLEAN_SHEET;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('educationTitle'), description: t('educationDescription'), alternates: alternates(locale, '/education') };
}

// Education is the square's page. It stands behind the statue in the hero, then shrinks to become the last of nineteen
// squares, one for each course, and the four semesters follow as four torn fields: black, white, grey and white.
export default async function EducationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('education');
  const L = (text: { en: string; zh: string }) => pick(text, locale);

  const facts = [
    { label: t('code'), value: PROGRAMME.code },
    { label: t('qf'), value: t('qfLevel', { level: PROGRAMME.qfLevel }) },
    { label: t('mode'), value: L(PROGRAMME.mode) },
    { label: t('period'), value: L(PROGRAMME.period) },
  ];
  const figures = [
    { value: PROGRAMME.finalTermGpa, decimals: 1, label: t('statTermGpa') },
    { value: ALL_COURSES.length, decimals: 0, label: t('statCourses') },
    { value: SEMESTERS.length, decimals: 0, label: t('statSemesters') },
  ];
  // The last course, the Final Year Project, is the tower's capstone and so is not counted among its ordinary squares.
  const courses = SEMESTERS.map((semester, index) => semester.courses.length - (index === SEMESTERS.length - 1 ? 1 : 0));

  return (
    <div className="page page-education">
      <StructuredData data={educationData(locale)} />
      <section className="poster-hero" data-shape="square">
        <div className="poster-intro" data-shape-clear="">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            <Scramble text={t('eyebrow')} />
          </p>
          <GlitchRevealText as="p" text={L(PROGRAMME.institution)} className="hero-subtitle" />
          <p className="hero-lede">{L(PROGRAMME.title)}</p>
        </div>
        <DadaTypography as="h1" text={t('title')} className="hero-title font-title" colorShift intensity={1} />
        <dl className="edu-facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
        <p className="edu-graduated">{L(PROGRAMME.graduated)}</p>
        <ReadymadeFigure work="hausmann" number={1} />
      </section>

      <section className="report" aria-label={t('report')} data-shape="capstone">
        <dl className="report-figures">
          <div className="report-lead">
            <dt>{t('statCgpa')}</dt>
            <dd>
              <Counter value={PROGRAMME.cgpa} decimals={1} className="font-title" />
            </dd>
          </div>
          {figures.map((figure) => (
            <div key={figure.label} className="report-figure">
              <dt>{figure.label}</dt>
              <dd>
                <Counter value={figure.value} decimals={figure.decimals} className="font-title" />
              </dd>
            </div>
          ))}
        </dl>
        <CourseTower courses={courses} />
      </section>

      <section className="section" aria-labelledby="timeline-heading">
        <RevealHeading id="timeline-heading" text={t('timeline')} />
        <SemesterTrack semesters={SEMESTERS} />
        <p className="footnote">{t('gradesNote')}</p>
      </section>
    </div>
  );
}
