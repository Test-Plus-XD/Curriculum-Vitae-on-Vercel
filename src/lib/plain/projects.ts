import type { Locale } from '@/i18n/routing';
import type { CaseFile, Dispatch, Excerpt, Exhibit, FlowStep } from '../casefile';
import { getCaseFile } from '../casefiles';
import { getCourse } from '../education';
import { COUNTS } from '../glance';
import { bi, formatDate, formatMonth, pick } from '../i18n-text';
import { SITE } from '../profile';
import { PROJECTS, buildTimeline, type Highlight, type Platform, type Project, type TimelineEntry } from '../projects';
import { pageUrl, plainUrl } from '../seo';
import { nameLink } from './cv';
import { escapeText, fence, image, link, list, section, steps, type Block, type PlainPage } from './markdown';
import { voice } from './voice';

/// The project list and the project pages as plain text. Both print only what the records hold: a project without a course, a
/// repository or a case file simply has no line for it.

// Says that a project is shared and whose repository it lives in. A private repository is named as private and never linked.
function coauthorship(project: Project, locale: Locale): Block[] {
  if (!project.coauthored) return [];
  const { either } = voice(locale);
  const owner = escapeText(project.coauthored.owner);
  return [
    project.coauthored.visibility === 'public'
      ? either(
          `This is a co-authored project. The repository belongs to ${owner} and is public.`,
          `這是協作項目，程式庫屬 ${owner} 所有，並已公開。`,
        )
      : either(
          `This is a co-authored project. The repository belongs to ${owner} and is private, so there is no link to it.`,
          `這是協作項目，程式庫屬 ${owner} 所有，並不公開，因此沒有連結。`,
        ),
  ];
}

// The date of a timeline entry. Where the record is only sure of the month, the date says so.
function entryDate(entry: TimelineEntry, locale: Locale): string {
  if (entry.type === 'video' || !entry.milestone.approximate) return formatDate(entry.date, locale);
  const month = formatMonth(entry.date, locale);
  return voice(locale).either(`${month} (approximate)`, `約${month}`);
}

// Where to look further: the tools, the courses, the repositories and the live site, as far as a project has them.
function references(project: Project, locale: Locale): string[] {
  const { words, say, linkTo, either, label, series, aside } = voice(locale);
  const lines: [string, string[]][] = [
    [words.project.tech, project.tech.map(escapeText)],
    [words.project.courses, project.courses.map((code) => aside(say(getCourse(code)?.name ?? bi(code)), code))],
    [words.project.repos, project.repos.map((repository) => linkTo(repository.label, repository.url))],
    [either('Live site', '網上版'), project.live ? [linkTo(project.live.label, project.live.url)] : []],
  ];
  return lines.filter(([, items]) => items.length > 0).map(([name, items]) => label(name, series(items)));
}

// One project in the list.
function listing(project: Project, locale: Locale): Block[] {
  const { words, say, either, label, series } = voice(locale);
  const path = `/projects/${project.id}`;
  const categories = project.categories.map((category) => words.projects[category]);
  return section(say(project.title), [
    say(project.tagline),
    say(project.summary),
    ...coauthorship(project, locale),
    ...list([
      ...(categories.length > 0 ? [label(either('Categories', '類別'), series(categories))] : []),
      label(either('Newest timeline entry', '時間線最新紀錄'), entryDate(buildTimeline(project)[0], locale)),
      ...references(project, locale),
      label(
        either('Read more', '詳情'),
        series([link(either('full text', '全文'), plainUrl(locale, path)), link(either('designed page', '設計版網頁'), pageUrl(locale, path))]),
      ),
    ]),
  ]);
}

// The list of all projects in one language.
export function projectsPage(locale: Locale): PlainPage {
  const { words, either } = voice(locale);
  const { projects: count, videos, caseFiles, coauthored } = COUNTS;
  return {
    title: words.projects.title,
    what: either(`This is the list of projects by ${nameLink(locale)} in plain text`, `這是${nameLink(locale)}項目列表的純文字版`),
    body: [
      either(
        `There are ${count} projects and ${videos} recorded demonstrations. Of the projects, ${caseFiles} have a case file of measured figures and engineering notes, and ${coauthored} are co-authored.`,
        `共 ${count} 個項目及 ${videos} 段示範影片，其中 ${caseFiles} 個項目附有實測數據及工程札記，${coauthored} 個為協作項目。`,
      ),
      ...PROJECTS.flatMap((project) => listing(project, locale)),
    ],
  };
}

// A measured figure and what it counts, as in "572 commits across five repositories".
function figure(fact: Highlight, locale: Locale): string {
  const digits = fact.decimals ?? 0;
  const value = fact.value.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${value}${fact.suffix ?? ''} ${voice(locale).say(fact.label)}`;
}

// One app or service of a project that has several, with the course it was built for.
function platformLine(platform: Platform, locale: Locale): string {
  const { words, say, either, label, series, prose, aside } = voice(locale);
  const course = platform.course && getCourse(platform.course);
  const name = platform.primary ? aside(say(platform.name), words.project.primary.toLowerCase()) : say(platform.name);
  const stack = series(platform.stack.split(' · ').map(escapeText));
  return label(name, course ? prose(stack, label(either('Course', '科目'), say(course.name))) : stack);
}

// One stage of how the system works. What it hands to the next stage goes on a line of its own.
function flowLine(step: FlowStep, position: number, locale: Locale): string {
  const { say, either, label, prose } = voice(locale);
  const stage = label(say(step.name), say(step.note));
  const next = position + 1;
  return step.link ? `${stage}\n${prose(label(either(`To step ${next}`, `銜接第 ${next} 步`), say(step.link)))}` : stage;
}

// One engineering note: what went wrong, what he decided and what came of it.
function dispatchBlocks(dispatch: Dispatch, locale: Locale): Block[] {
  const { words, say, label } = voice(locale);
  return section(
    say(dispatch.title),
    [
      label(`**${words.project.problem}**`, say(dispatch.problem)),
      label(`**${words.project.decision}**`, say(dispatch.decision)),
      label(`**${words.project.result}**`, say(dispatch.result)),
    ],
    3,
  );
}

// A picture with its description, and its caption underneath.
function exhibitBlocks(exhibit: Exhibit, locale: Locale): Block[] {
  return [image(pick(exhibit.alt, locale), `${SITE.url}${exhibit.src}`), voice(locale).say(exhibit.caption)];
}

// A source excerpt: where it comes from, the code itself and what to notice in it.
function excerptBlocks(excerpt: Excerpt, locale: Locale): Block[] {
  const { say } = voice(locale);
  return section(say(excerpt.title), [link(excerpt.path, excerpt.url), fence(excerpt.code, excerpt.language), say(excerpt.note)], 3);
}

// One dated entry of the timeline. A video says that it is one, and of what kind.
function timelineLine(entry: TimelineEntry, locale: Locale): string {
  const { words, say, linkTo, either, label, aside } = voice(locale);
  const date = entryDate(entry, locale);
  if (entry.type === 'milestone') return label(date, say(entry.milestone.title));
  const { title, url, kind } = entry.video;
  const name = words.project[kind];
  return label(date, aside(linkTo(title, url), either(`${name.toLowerCase()} video`, `${name}影片`)));
}

// The projects before and after this one in the site's order, then the whole list.
function neighbours(project: Project, locale: Locale): string[] {
  const { words, linkTo, either, label } = voice(locale);
  const position = PROJECTS.indexOf(project);
  const around: [string, Project | undefined][] = [
    [either('Previous', '上一個'), PROJECTS[position - 1]],
    [either('Next', '下一個'), PROJECTS[position + 1]],
  ];
  return [
    ...around.flatMap(([name, other]) => (other ? [label(name, linkTo(other.title, plainUrl(locale, `/projects/${other.id}`)))] : [])),
    link(words.cv.allProjects, plainUrl(locale, '/projects')),
  ];
}

// One project's page in one language.
export function projectPage(project: Project, locale: Locale): PlainPage {
  const { words, say, either } = voice(locale);
  const { project: labels } = words;
  const caseFile: Partial<CaseFile> = getCaseFile(project.id) ?? {};
  const { facts = project.highlights ?? [], role, contributions = [], flow = [], dispatches = [], exhibits = [], excerpts = [] } = caseFile;
  return {
    title: say(project.title),
    what: either(
      `This is one project from the portfolio of ${nameLink(locale)}, in plain text`,
      `這是${nameLink(locale)}作品集其中一個項目的純文字版`,
    ),
    body: [
      say(project.tagline),
      say(project.summary),
      ...coauthorship(project, locale),
      ...section(labels.byNumbers, list(facts.map((fact) => figure(fact, locale)))),
      ...section(labels.role, role ? [say(role)] : []),
      ...section(words.projects.contributions, list(contributions.map(say))),
      ...section(labels.overview, [say(project.description), ...list((project.details ?? []).map(say))]),
      ...section(labels.platforms, list((project.platforms ?? []).map((platform) => platformLine(platform, locale)))),
      ...section(labels.howItWorks, steps(flow.map((step, index) => flowLine(step, index + 1, locale)))),
      ...section(labels.dispatches, dispatches.flatMap((dispatch) => dispatchBlocks(dispatch, locale))),
      ...section(labels.exhibits, exhibits.flatMap((exhibit) => exhibitBlocks(exhibit, locale))),
      ...section(labels.excerpts, excerpts.flatMap((excerpt) => excerptBlocks(excerpt, locale))),
      ...section(
        either(`${labels.timeline}, newest first`, `${labels.timeline}（由新至舊）`),
        list(buildTimeline(project).map((entry) => timelineLine(entry, locale))),
      ),
      ...section(either('Further details', '其他資料'), list(references(project, locale))),
      ...section(either('More projects', '其他項目'), list(neighbours(project, locale))),
    ],
  };
}
