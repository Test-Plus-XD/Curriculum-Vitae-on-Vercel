import { ALL_COURSES, PROGRAMME } from '../education';
import { COUNTS, INVITATION, glance } from '../glance';
import { SITE } from '../profile';
import { PROJECTS } from '../projects';
import { PAGE_PATHS, pageUrl, plainUrl } from '../seo';
import { PROJECTS_BY_WEIGHT, contactLines, fullName } from './cv';
import { composePage } from './index';
import { link, list, section, write, type Block } from './markdown';
import { voice } from './voice';

/// The two files that stand for the whole site: /llms.txt, an index in the format proposed at llmstxt.org, and /llms-full.txt, the
/// complete English edition in one piece.

// Every public repository, named by its project. A note says whose it is, or which one it is when the project has several.
function repositories(): string[] {
  const { say, label } = voice('en');
  return PROJECTS.flatMap((project) =>
    project.repos.map((repository) => {
      const address = link(project.title.en, repository.url);
      if (project.coauthored) return label(address, `co-authored, in ${project.coauthored.owner}’s repository`);
      return project.repos.length > 1 ? label(address, say(repository.label)) : address;
    }),
  );
}

// The index. The format allows no second-level heading before the lists of links, and nothing but links under one.
export function llmsIndex(): string {
  const { say, label } = voice('en');
  const entry = (name: string, address: string, note: string) => label(link(name, address), note);
  return write([
    { level: 1, text: fullName('en') },
    '> The CV and portfolio of a software developer in Hong Kong, in English and Traditional Chinese: his projects, his education and his work experience.',
    say(INVITATION),
    'At a glance:',
    ...list(glance().map(say)),
    'Contact:',
    ...list(contactLines('en')),
    'Every page of the site is also published as Markdown, at the same address with .md added. The page and project links below go to the Markdown.',
    ...section(
      'Pages',
      list([
        entry('Curriculum Vitae', plainUrl('en', ''), 'profile, all projects in brief, education, work experience, achievements and skills'),
        entry('Education', plainUrl('en', '/education'), `the programme, its final CGPA of ${PROGRAMME.cgpa.toFixed(1)} and all ${ALL_COURSES.length} courses`),
        entry('Projects', plainUrl('en', '/projects'), `all ${COUNTS.projects} projects with their dates, courses, tools and repositories`),
        entry('The whole English edition', `${SITE.url}/llms-full.txt`, 'these pages and every project in one file'),
      ]),
    ),
    ...section(
      'Projects',
      list(PROJECTS_BY_WEIGHT.map((project) => entry(project.title.en, plainUrl('en', `/projects/${project.id}`), say(project.summary)))),
    ),
    ...section(
      'Traditional Chinese edition',
      list([
        entry('個人履歷', plainUrl('zh-hk', ''), 'the CV'),
        entry('學歷', plainUrl('zh-hk', '/education'), 'the academic record'),
        entry('項目', plainUrl('zh-hk', '/projects'), 'all projects, each linked to its own page'),
      ]),
    ),
    ...section('Source code', list([entry('This website', SITE.source, 'Next.js; its pages and this file are written from the same data'), ...repositories()])),
  ]);
}

// The whole English edition. Each page becomes a second-level section, so its own headings all move down by one.
export function llmsFull(): string {
  const pages = PAGE_PATHS.map((path): Block[] => {
    const page = composePage('en', path);
    return page ? [{ level: 1, text: page.title }, link('Designed page', pageUrl('en', path)), ...page.body] : [];
  });
  return [
    write([
      { level: 1, text: fullName('en') },
      `This is the whole English edition of Baldwin’s site in one file: his CV, his academic record, the list of projects and then each project in full. It is also available ${link('as a designed site', pageUrl('en', ''))}, and ${link('an index', `${SITE.url}/llms.txt`)} links to each page on its own.`,
      `> ${voice('en').say(INVITATION)}`,
    ]),
    ...pages.map((page) => write(page, 1)),
  ].join('\n');
}
