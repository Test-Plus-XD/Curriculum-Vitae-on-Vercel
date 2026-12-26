import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, ArrowUpRight, Github, Radio } from '@/components/icons';
import { PROJECTS, PROJECT_IDS, buildTimeline, coverFilm, getProject } from '@/lib/projects';
import { getCaseFile } from '@/lib/casefiles';
import { getCourse } from '@/lib/education';
import { forDropCap, formatDate, pick } from '@/lib/i18n-text';
import { alternates } from '@/lib/seo';
import { projectData } from '@/lib/structured-data';
import { fitTitle } from '@/lib/titleFit';
import DadaTypography from '@/components/fx/DadaTypography';
import Scatter from '@/components/fx/Scatter';
import Magnetic from '@/components/fx/Magnetic';
import Scramble from '@/components/fx/Scramble';
import TransitionLink from '@/components/transition/TransitionLink';
import DevTimeline from '@/components/DevTimeline';
import DetailPhoto from '@/components/DetailPhoto';
import CaseEmblem from '@/components/emblem/CaseEmblem';
import FactSheet from '@/components/FactSheet';
import { CaseDispatches, CaseExcerpts, CaseExhibits, CaseFlow } from '@/components/CaseSections';
import RevealHeading from '@/components/fx/RevealHeading';
import ProjectAbstract from '@/components/abstracts';
import { REPO_POSTERS } from '@/components/posters';
import KeepCompounds from '@/components/KeepCompounds';
import OrbitDiagram from '@/components/OrbitDiagram';
import StructuredData from '@/components/StructuredData';

export const dynamicParams = false;
// The year in the footer is derived from the current date, so regenerate the pages daily.
export const revalidate = 86400;

export function generateStaticParams() {
  return PROJECT_IDS.map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale, id } = await params;
  const project = getProject(id);
  if (!project) return {};
  return {
    title: pick(project.title, locale),
    description: pick(project.summary, locale),
    alternates: alternates(locale, `/projects/${id}`),
  };
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const project = getProject(id);
  if (!project) notFound();

  const t = await getTranslations('project');
  const tc = await getTranslations('controls');
  const tp = await getTranslations('projects');
  const tn = await getTranslations('transition');
  const L = (text: { en: string; zh: string }) => pick(text, locale);
  const title = L(project.title);
  const timeline = buildTimeline(project);
  const caseFile = getCaseFile(id);
  // Measured facts from the case file replace the record's older highlights where both exist.
  const facts = caseFile?.facts ?? project.highlights;
  // A short story is set in larger type, so that it can hold its own beside the emblem. A Chinese character counts for about two letters.
  const story = L(project.description);
  const weight = story.length * (locale === 'zh-hk' ? 2.2 : 1);
  const storySize = weight < 260 ? 'is-brief' : weight < 620 ? 'is-short' : '';
  // The title is set as large as the page allows, on a wide sheet and on a phone.
  const titleFit = {
    '--units-wide': fitTitle(title, { width: 1144, height: 340, largest: 260 }),
    '--units-phone': fitTitle(title, { width: 350, height: 300, largest: 130 }),
  } as CSSProperties;

  // The still of one film is pasted into the hero as a press photograph (Pour Rice shows its app icon).
  const lead = id === 'pourrice' ? undefined : coverFilm(project);
  // With no reel to show, a hand-drawn poster of the repository takes the photograph's place.
  const Poster = !lead && id !== 'pourrice' ? REPO_POSTERS[id] : undefined;
  // The neighbouring stories in the gazette's order, wrapping round at either end.
  const at = PROJECT_IDS.indexOf(id);
  const prev = PROJECTS[(at - 1 + PROJECTS.length) % PROJECTS.length];
  const next = PROJECTS[(at + 1) % PROJECTS.length];

  return (
    <div className="page page-detail">
      <StructuredData data={projectData(project, locale)} />
      <TransitionLink href="/projects" label={tn('projects')} className="back-link">
        <span className="back-link-mark">
          <ArrowLeft size={13} />
        </span>
        {tc('back')}
      </TransitionLink>

      <section className="case-hero" data-shape="bar">
        <p className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          <Scramble text={L(project.tagline)} />
        </p>
        <div className="case-title-box" style={titleFit}>
          <DadaTypography as="h1" text={title} className="case-title font-title" colorShift intensity={0.9} />
        </div>
        <div className="case-hero-foot">
          <div className="case-hero-copy" data-shape-clear="">
            {(project.coauthored || project.categories.length > 0) && (
              <ul className="card-cats">
                {project.coauthored && <li className="badge badge-coauthored">{tp('coauthored')}</li>}
                {project.categories.map((c) => (
                  <li key={c} className={`badge badge-${c}`}>
                    {tp(c)}
                  </li>
                ))}
              </ul>
            )}
            <p className="hero-lede">{L(project.summary)}</p>
            {(project.live || project.repos.length > 0) && (
              <div className="detail-actions">
                {project.live && (
                  <Magnetic>
                    <a href={project.live.url} target="_blank" rel="noopener noreferrer" className="action-button action-primary">
                      <Radio size={20} />
                      {L(project.live.label)}
                    </a>
                  </Magnetic>
                )}
                {project.repos.length > 0 && (
                  <div className="repo-strip">
                    <span className="repo-strip-mark" aria-hidden="true">
                      <Github size={27} />
                    </span>
                    <ul aria-label={t('repos')}>
                      {project.repos.map((r) => (
                        <li key={r.url}>
                          <a href={r.url} target="_blank" rel="noopener noreferrer">
                            {L(r.label)}
                            <ArrowUpRight size={12} />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
          {id === 'pourrice' && (
            <figure className="project-app-icon" data-shape-anchor="">
              <Image
                src="/images/pour-rice-app-light.png"
                alt={locale === 'zh-hk' ? 'Pour Rice 倒米應用程式圖示' : 'Pour Rice app icon'}
                width={480}
                height={480}
                className="project-app-icon-light"
                unoptimized
              />
              <Image
                src="/images/pour-rice-app-dark.png"
                alt=""
                width={480}
                height={480}
                className="project-app-icon-dark"
                aria-hidden="true"
                unoptimized
              />
            </figure>
          )}
          {lead && (
            <Scatter as="div" className="detail-photo-wrap" variant="collage">
              <DetailPhoto
                video={lead}
                caption={L(lead.title)}
                credit={`${tp(project.cover ? 'gazette.creditChosen' : 'gazette.credit', { count: project.videos.length })} · ${formatDate(lead.date, locale)}`}
              />
            </Scatter>
          )}
          {Poster && (
            <Scatter as="div" className="detail-photo-wrap" variant="collage">
              <figure className="detail-photo">
                <div className="detail-photo-plate" data-shape-anchor="">
                  <Poster locale={locale} />
                </div>
                <figcaption>
                  <span>{tp('gazette.poster')}</span>
                </figcaption>
              </figure>
            </Scatter>
          )}
        </div>
      </section>

      <div className="case-body" data-shape="thread">
        {/* The margin that the red reading thread is drawn down. */}
        <span className="thread-rail" data-shape-anchor="" aria-hidden="true" />
        {/* The numbers cover the page while the hero's bar turns into the thread, so no red passes behind the text. */}
        {facts && facts.length > 0 && <FactSheet facts={facts} />}

        <section className="section case-overview" aria-labelledby="overview-heading">
          <CaseEmblem id={id} />
          <RevealHeading id="overview-heading" text={t('overview')} />
          <p className={`detail-description ${storySize}`}>{forDropCap(story)}</p>
          {project.details && (
            <Scatter as="ul" className="detail-points" variant="rise">
              {project.details.map((d, i) => (
                <li key={i}>{L(d)}</li>
              ))}
            </Scatter>
          )}
        </section>

        <div className="case-pair">
          <section className="section" aria-labelledby="abstract-heading">
            <RevealHeading id="abstract-heading" text={t('abstract')} />
            <ProjectAbstract id={id} locale={locale} />
          </section>

          {/* The imprint: who did what, with which tools, for which course, and where the source is. */}
          <div className="imprint">
            {caseFile && (
              <section className="imprint-block imprint-role">
                <h2>{t('role')}</h2>
                <p>{L(caseFile.role)}</p>
              </section>
            )}
            {project.tech.length > 0 && (
              <section className="imprint-block imprint-tools">
                <h2>{t('tech')}</h2>
                <ul className="imprint-tech">
                  {project.tech.map((tech) => (
                    <li key={tech}>{tech}</li>
                  ))}
                </ul>
              </section>
            )}
            {project.courses.length > 0 && (
              <section className="imprint-block">
                <h2>{t('courses')}</h2>
                <ul className="imprint-list">
                  {project.courses.map((code) => {
                    const course = getCourse(code);
                    return (
                      <li key={code}>
                        {course ? L(course.name) : code}
                        {course && <> <span className="imprint-code">{code}</span></>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            <section className="imprint-block">
              <h2>{t('repos')}</h2>
              {project.coauthored && <p>{tp('owner', { owner: project.coauthored.owner })}</p>}
              {project.coauthored?.visibility === 'private' ? (
                <p>{tp('privateRepo')}</p>
              ) : project.repos.length > 0 ? (
                <ul className="imprint-list">
                  {project.repos.map((r) => (
                    <li key={r.url}>
                      <a href={r.url} target="_blank" rel="noopener noreferrer">
                        {L(r.label)}
                        <ArrowUpRight size={11} />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{t('noRepo')}</p>
              )}
            </section>
          </div>
        </div>

        {caseFile?.contributions && (
          <section className="section" aria-labelledby="contributions-heading">
            <RevealHeading id="contributions-heading" text={tp('contributions')} />
            <Scatter as="ul" className="detail-points" variant="rise">
              {caseFile.contributions.map((c) => (
                <li key={c.en}>{L(c)}</li>
              ))}
            </Scatter>
          </section>
        )}

        {project.platforms && (
          <section className="section" aria-labelledby="platforms-heading">
            <RevealHeading id="platforms-heading" text={t('platforms')} />
            <div className="platforms-layout">
              <OrbitDiagram
                core="Firebase"
                services={[{ label: 'Vercel API' }, { label: 'Socket.IO' }]}
                clients={[
                  { label: 'PWA', sub: 'Ionic', primary: true },
                  { label: 'Android', sub: 'Flutter' },
                  { label: 'iOS', sub: 'Swift' },
                ]}
              />
              <Scatter as="ul" className="platform-list" variant="rise">
                {project.platforms.map((p) => {
                  const course = p.course ? getCourse(p.course) : undefined;
                  return (
                    <li key={p.name.en} className="platform-item">
                      <p className="platform-name">
                        {L(p.name)}{' '}
                        {p.primary && (
                          <span className="badge badge-primary">
                            {t('primary')}
                          </span>
                        )}
                      </p>
                      <p className="platform-stack">
                        {p.stack}
                      </p>
                      {course && (
                        <p className="platform-course">
                          {`${course.code} · ${L(course.name)}`}
                        </p>
                      )}
                    </li>
                  );
                })}
              </Scatter>
            </div>
          </section>
        )}

        {caseFile?.flow && (
          <section className="section" aria-labelledby="flow-heading">
            <RevealHeading id="flow-heading" text={t('howItWorks')} />
            <CaseFlow steps={caseFile.flow} />
          </section>
        )}

        {caseFile?.exhibits && (
          <section className="section" aria-labelledby="exhibits-heading">
            <RevealHeading id="exhibits-heading" text={t('exhibits')} />
            <CaseExhibits exhibits={caseFile.exhibits} />
          </section>
        )}

        {caseFile && caseFile.dispatches.length > 0 && (
          <section className="section" aria-labelledby="dispatches-heading">
            <RevealHeading id="dispatches-heading" text={t('dispatches')} />
            <CaseDispatches dispatches={caseFile.dispatches} />
          </section>
        )}

        {caseFile?.excerpts && (
          <section className="section" aria-labelledby="excerpts-heading">
            <RevealHeading id="excerpts-heading" text={t('excerpts')} />
            <CaseExcerpts excerpts={caseFile.excerpts} />
          </section>
        )}

        <section className="section" aria-labelledby="timeline-heading">
          <RevealHeading id="timeline-heading" text={t('timeline')} />
          {project.videos.length === 0 && <p className="footnote">{t('noVideos')}</p>}
          <DevTimeline entries={timeline} />
        </section>
      </div>

      <nav className="story-nav" aria-label={t('moreStories')}>
        <TransitionLink href={`/projects/${prev.id}`} label={L(prev.title)} className="story-nav-link is-prev">
          {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
          <img className="story-nav-hand" src="/images/press/point-left.webp" alt="" width={1200} height={520} loading="lazy" draggable={false} />
          <span className="story-nav-kicker">{t('previousStory')}</span>{' '}
          <span className="story-nav-title font-title">
            <KeepCompounds text={L(prev.title)} />
          </span>{' '}
          <span className="story-nav-deck">{L(prev.tagline)}</span>
        </TransitionLink>{' '}
        <TransitionLink href={`/projects/${next.id}`} label={L(next.title)} className="story-nav-link is-next">
          {/* eslint-disable-next-line @next/next/no-img-element -- a baked halftone print, already at its final size */}
          <img className="story-nav-hand" src="/images/press/point-right.webp" alt="" width={1200} height={520} loading="lazy" draggable={false} />
          <span className="story-nav-kicker">{t('nextStory')}</span>{' '}
          <span className="story-nav-title font-title">
            <KeepCompounds text={L(next.title)} />
          </span>{' '}
          <span className="story-nav-deck">{L(next.tagline)}</span>
        </TransitionLink>
      </nav>
    </div>
  );
}
