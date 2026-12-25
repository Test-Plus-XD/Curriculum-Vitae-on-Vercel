import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, ArrowUpRight, Github, Radio } from '@/components/icons';
import { PROJECTS, PROJECT_IDS, buildTimeline, getProject, videosNewestFirst } from '@/lib/projects';
import { getCaseFile } from '@/lib/casefiles';
import { getCourse } from '@/lib/education';
import { formatDate, pick } from '@/lib/i18n-text';
import { alternates } from '@/lib/seo';
import DadaTypography from '@/components/fx/DadaTypography';
import Scatter from '@/components/fx/Scatter';
import Magnetic from '@/components/fx/Magnetic';
import Scramble from '@/components/fx/Scramble';
import TransitionLink from '@/components/transition/TransitionLink';
import DevTimeline from '@/components/DevTimeline';
import DetailPhoto from '@/components/DetailPhoto';
import FactSheet from '@/components/FactSheet';
import { CaseDispatches, CaseExcerpts, CaseExhibits, CaseFlow } from '@/components/CaseSections';
import RevealHeading from '@/components/fx/RevealHeading';
import { Tape } from '@/components/collage/Paper';
import ProjectAbstract from '@/components/abstracts';
import { REPO_POSTERS } from '@/components/posters';
import KeepCompounds from '@/components/KeepCompounds';
import OrbitDiagram from '@/components/OrbitDiagram';

export const dynamicParams = false;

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
  let section = 0;
  const index = () => String(++section).padStart(2, '0');
  // The latest reel's still is pasted into the hero as a press photograph (Pour Rice shows its app icon).
  const lead = id === 'pourrice' ? undefined : videosNewestFirst(project)[0];
  // With no reel to show, a hand-drawn poster of the repository takes the photograph's place.
  const Poster = !lead && id !== 'pourrice' ? REPO_POSTERS[id] : undefined;
  // The neighbouring stories in the gazette's order, wrapping round at either end.
  const at = PROJECT_IDS.indexOf(id);
  const prev = PROJECTS[(at - 1 + PROJECTS.length) % PROJECTS.length];
  const next = PROJECTS[(at + 1) % PROJECTS.length];

  return (
    <div className="page page-detail">
      <TransitionLink href="/projects" label={tn('projects')} className="back-link">
        <span className="back-link-mark">
          <ArrowLeft size={13} />
        </span>
        {tc('back')}
      </TransitionLink>

      <section className={`detail-hero ${id === 'pourrice' ? 'detail-hero-pour-rice' : ''}`} data-shape="bar">
        <div className={`detail-hero-layout ${lead || Poster ? 'has-photo' : ''}`}>
          <div className="detail-hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              <Scramble text={L(project.tagline)} />
            </p>
            <DadaTypography as="h1" text={title} className="hero-title detail-title font-title" colorShift intensity={0.9} />
            {(project.coauthored || project.categories.length > 0) && (
              <ul className="card-cats">
                {project.coauthored && (
                  <li className="badge badge-coauthored">
                    {tp('coauthored')}
                  </li>
                )}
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
                credit={`${tp('gazette.credit', { count: project.videos.length })} · ${formatDate(lead.date, locale)}`}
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

      {facts && facts.length > 0 && <FactSheet facts={facts} />}

      <div className="detail-grid" data-shape="thread">
        {/* The margin that the red reading thread is drawn down. */}
        <span className="thread-rail" data-shape-anchor="" aria-hidden="true" />
        <div className="detail-main">
          <section className="section" aria-labelledby="overview-heading">
            <RevealHeading id="overview-heading" text={t('overview')} index={index()} />
            <p className="detail-description">{L(project.description)}</p>
            {project.details && (
              <Scatter as="ul" className="detail-points" variant="rise">
                {project.details.map((d, i) => (
                  <li key={i}>{L(d)}</li>
                ))}
              </Scatter>
            )}
          </section>

          <section className="section" aria-labelledby="abstract-heading">
            <RevealHeading id="abstract-heading" text={t('abstract')} index={index()} />
            <ProjectAbstract id={id} locale={locale} />
          </section>

          {caseFile?.contributions && (
            <section className="section" aria-labelledby="contributions-heading">
              <RevealHeading id="contributions-heading" text={tp('contributions')} index={index()} />
              <Scatter as="ul" className="detail-points" variant="rise">
                {caseFile.contributions.map((c) => (
                  <li key={c.en}>{L(c)}</li>
                ))}
              </Scatter>
            </section>
          )}

          {project.platforms && (
            <section className="section" aria-labelledby="platforms-heading">
              <RevealHeading id="platforms-heading" text={t('platforms')} index={index()} />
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
                          {L(p.name)}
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
              <RevealHeading id="flow-heading" text={t('howItWorks')} index={index()} />
              <CaseFlow steps={caseFile.flow} />
            </section>
          )}

          {caseFile?.exhibits && (
            <section className="section" aria-labelledby="exhibits-heading">
              <RevealHeading id="exhibits-heading" text={t('exhibits')} index={index()} />
              <CaseExhibits exhibits={caseFile.exhibits} />
            </section>
          )}

          {caseFile && caseFile.dispatches.length > 0 && (
            <section className="section" aria-labelledby="dispatches-heading">
              <RevealHeading id="dispatches-heading" text={t('dispatches')} index={index()} />
              <CaseDispatches dispatches={caseFile.dispatches} />
            </section>
          )}

          {caseFile?.excerpts && (
            <section className="section" aria-labelledby="excerpts-heading">
              <RevealHeading id="excerpts-heading" text={t('excerpts')} index={index()} />
              <CaseExcerpts excerpts={caseFile.excerpts} />
            </section>
          )}

          <section className="section" aria-labelledby="timeline-heading">
            <RevealHeading id="timeline-heading" text={t('timeline')} index={index()} />
            {project.videos.length === 0 && <p className="footnote">{t('noVideos')}</p>}
            <DevTimeline entries={timeline} />
          </section>
        </div>

        <aside className="detail-side">
          <div className="side-panel">
            <Tape className="tape-top no-print" />
            {caseFile && (
              <div className="side-block">
                <h2 className="side-title">
                  {t('role')}
                </h2>
                <p className="side-role">{L(caseFile.role)}</p>
              </div>
            )}
            {project.tech.length > 0 && (
              <div className="side-block">
                <h2 className="side-title">
                  {t('tech')}
                </h2>
                <ul className="card-tech">
                  {project.tech.map((tech) => (
                    <li key={tech} className="tech-chip">
                      {tech}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {project.courses.length > 0 && (
              <div className="side-block">
                <h2 className="side-title">
                  {t('courses')}
                </h2>
                <ul className="side-courses">
                  {project.courses.map((code) => {
                    const course = getCourse(code);
                    return (
                      <li key={code}>
                        <span className="course-code">{code}</span>
                        {course ? L(course.name) : code}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <div className="side-block">
              <h2 className="side-title">
                {t('repos')}
              </h2>
              {project.coauthored && <p className="side-muted">{tp('owner', { owner: project.coauthored.owner })}</p>}
              {project.coauthored?.visibility === 'private' ? (
                <p className="side-muted">{tp('privateRepo')}</p>
              ) : project.repos.length > 0 ? (
                <ul className="side-links">
                  {project.repos.map((r) => (
                    <li key={r.url}>
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="soviet-link">
                        <Github size={14} aria-hidden="true" />
                        {L(r.label)}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="side-muted">{t('noRepo')}</p>
              )}
            </div>
          </div>
        </aside>
      </div>

      <nav className="story-nav-wrap" aria-label={t('moreStories')}>
        <Scatter as="div" className="story-nav" variant="collage">
          <TransitionLink href={`/projects/${prev.id}`} label={L(prev.title)} className="story-nav-link is-prev">
            <span className="story-nav-kicker">
              <ArrowLeft size={14} aria-hidden="true" />
              {t('previousStory')}
            </span>
            <span className="story-nav-title font-title">
              <KeepCompounds text={L(prev.title)} />
            </span>
            <span className="story-nav-deck">{L(prev.tagline)}</span>
          </TransitionLink>
          <TransitionLink href={`/projects/${next.id}`} label={L(next.title)} className="story-nav-link is-next">
            <span className="story-nav-kicker">
              {t('nextStory')}
              <ArrowRight size={14} aria-hidden="true" />
            </span>
            <span className="story-nav-title font-title">
              <KeepCompounds text={L(next.title)} />
            </span>
            <span className="story-nav-deck">{L(next.tagline)}</span>
          </TransitionLink>
        </Scatter>
      </nav>
    </div>
  );
}
