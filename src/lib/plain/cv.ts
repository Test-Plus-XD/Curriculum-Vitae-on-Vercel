import type { Locale } from '@/i18n/routing';
import { ACHIEVEMENTS, CERTIFICATION, EXPERIENCE, LANGUAGES, SKILL_GROUPS } from '../cv';
import { PROGRAMME, SEMESTERS } from '../education';
import { glance } from '../glance';
import { CONTACTS, PROFILE, contactLabel, getAge, type ContactKind } from '../profile';
import { FEATURED_IDS, PROJECTS } from '../projects';
import { plainUrl } from '../seo';
import { link, list, section, type Block, type PlainPage } from './markdown';
import { voice } from './voice';

/// The CV as plain text. The strongest facts come first, then how to reach him, then the evidence. The lists that a reader only
/// checks against a vacancy come last.

// Every project, with the ones selected for the designed CV first and the rest in the site's own order.
export const PROJECTS_BY_WEIGHT = [
  ...FEATURED_IDS.flatMap((id) => PROJECTS.filter((project) => project.id === id)),
  ...PROJECTS.filter((project) => !FEATURED_IDS.includes(project.id)),
];

// His name in both languages, starting with the one the page is written in.
export function fullName(locale: Locale): string {
  const { name } = PROFILE;
  return locale === 'zh-hk' ? `${name.zh}（${name.en}）` : `${name.en} (${name.zh})`;
}

// The same name as a link to the CV, for the opening sentence of every other page.
export function nameLink(locale: Locale): string {
  return link(fullName(locale), plainUrl(locale, ''));
}

// Every way to reach him, one line each, as links that show the address or the number itself.
export function contactLines(locale: Locale): string[] {
  const { words, label } = voice(locale);
  const names: Record<ContactKind, string> = { ...words.cv.labels, youtube: 'YouTube' };
  return CONTACTS.map((contact) => label(names[contact.kind], link(contactLabel(contact, locale), contact.href)));
}

// All projects, one line each, linked to their own pages.
function projects(locale: Locale): Block[] {
  const { say, linkTo, either, label, prose } = voice(locale);
  const count = PROJECTS.length;
  const selected = FEATURED_IDS.length;
  const index = link(either('project list', '項目列表'), plainUrl(locale, '/projects'));
  return [
    either(
      `All ${count} projects, his ${selected} selected ones first. The ${index} also gives their dates, courses, tools and repositories.`,
      `全部 ${count} 個項目，首 ${selected} 個為精選項目。${index}另載有各項目的日期、科目、技術及儲存庫。`,
    ),
    ...list(
      PROJECTS_BY_WEIGHT.map((project) =>
        label(linkTo(project.title, plainUrl(locale, `/projects/${project.id}`)), prose(say(project.tagline), say(project.summary))),
      ),
    ),
  ];
}

// The programme, its results and the graded final semester. The full course record has a page of its own.
function education(locale: Locale): Block[] {
  const { words, say, either, label, phrase, prose } = voice(locale);
  const { institution, title, code, qfLevel, mode, period, graduated, cgpa, finalTermGpa } = PROGRAMME;
  const finalSemester = SEMESTERS[SEMESTERS.length - 1];
  return section(
    say(title),
    [
      prose(
        phrase(say(institution), say(period)),
        phrase(say(mode), either(`QF Level ${qfLevel}`, `資歷架構第 ${qfLevel} 級`)),
        label(words.education.code, code),
      ),
      ...list([label(words.cv.cgpa, cgpa.toFixed(1)), label(words.cv.termGpa, finalTermGpa.toFixed(1)), say(graduated)]),
      either('Grades in the final semester:', '最後學期成績：'),
      ...list(finalSemester.courses.map((course) => (course.grade ? label(say(course.name), course.grade) : say(course.name)))),
      link(words.cv.fullRecord, plainUrl(locale, '/education')),
    ],
    3,
  );
}

// Each job with its employer, its dates and what he did there.
function experience(locale: Locale): Block[] {
  const { say, prose } = voice(locale);
  return EXPERIENCE.flatMap((job) =>
    section(say(job.role), [prose(say(job.organisation), say(job.period)), ...list(job.points.map(say))], 3),
  );
}

// The CV page in one language.
export function cvPage(locale: Locale): PlainPage {
  const { words, say, either, label, series, phrase, prose } = voice(locale);
  const { cv: labels } = words;
  const age = getAge();
  return {
    title: either(`${fullName(locale)}: ${labels.document}`, `${fullName(locale)}${labels.document}`),
    what: either('This is Baldwin’s CV in plain text', '這是 Baldwin 個人履歷的純文字版'),
    body: [
      prose(phrase(say(PROFILE.title), say(PROFILE.location), either(`aged ${age}`, `${age} 歲`)), say(PROFILE.descriptor)),
      ...section(either('At a glance', '重點一覽'), list(glance().map(say))),
      ...section(labels.contact, list(contactLines(locale))),
      ...section(labels.profile, PROFILE.summary.map(say)),
      ...section(words.projects.title, projects(locale)),
      ...section(labels.education, education(locale)),
      ...section(labels.experience, experience(locale)),
      ...section(
        labels.achievements,
        list(ACHIEVEMENTS.map((entry) => label(phrase(say(entry.title), entry.year), prose(say(entry.award), say(entry.detail))))),
      ),
      ...section(labels.skills, list(SKILL_GROUPS.map((group) => label(say(group.label), series(group.items.map(say)))))),
      ...section(labels.languages, list(LANGUAGES.map((language) => label(say(language.name), say(language.level))))),
      ...section(labels.certification, list([label(say(CERTIFICATION.name), say(CERTIFICATION.result))])),
    ],
  };
}
