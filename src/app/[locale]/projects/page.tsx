import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { paginateEdition, PROJECTS } from '@/lib/projects';
import { pick } from '@/lib/i18n-text';
import { getCaseFile } from '@/lib/casefiles';
import { COUNTS } from '@/lib/glance';
import { getYesterday } from '@/lib/yesterday';
import { alternates } from '@/lib/seo';
import { projectsData } from '@/lib/structured-data';
import { CLEAN_SHEET } from '@/lib/theme-colour';
import Scramble from '@/components/fx/Scramble';
import EditionIndex from '@/components/EditionIndex';
import ProjectsGazette from '@/components/ProjectsGazette';
import StructuredData from '@/components/StructuredData';
import ReadymadeFigure from '@/components/readymade/ReadymadeFigure';
import Seesaw from '@/components/Seesaw';
import ObjetsFigure from '@/components/objets/ObjetsFigure';

// Regenerate the issue date daily, following the CV page's date-sensitive content.
export const revalidate = 86400;
export const viewport = CLEAN_SHEET;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return { title: t('projectsTitle'), description: t('projectsDescription', { projects: COUNTS.projects, videos: COUNTS.videos }), alternates: alternates(locale, '/projects') };
}

export default async function ProjectsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('projects');
  // Only the facts cross to the browser: the case files themselves stay on the server.
  const facts = Object.fromEntries(PROJECTS.map((p) => [p.id, (getCaseFile(p.id)?.facts ?? p.highlights ?? []).slice(0, 4)]));

  const stories = paginateEdition(PROJECTS).flatMap((page, number) =>
    page.map((project) => ({
      id: project.id,
      title: pick(project.title, locale),
      tagline: pick(project.tagline, locale),
      page: t('gazette.folio', { page: number + 1 }),
    })),
  );

  return (
    <div className="page page-projects">
      <StructuredData data={projectsData(locale)} />
      <section className="poster-hero" data-shape="circle">
        <div className="poster-intro" data-shape-clear="">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            <Scramble text={t('eyebrow')} />
          </p>
          <p className="hero-lede">{t('intro', COUNTS)}</p>
        </div>
        <Seesaw title={t('title')}>
          <ReadymadeFigure work="duchamp" number={2} />
        </Seesaw>
      </section>

      <ProjectsGazette projects={PROJECTS} facts={facts} issueDate={getYesterday()} />

      <EditionIndex heading={t('index')} stories={stories} />

      <ObjetsFigure />
    </div>
  );
}
