import { createTranslator } from 'next-intl';
import { routing } from '@/i18n/routing';
import en from '@/messages/en.json';
import zh from '@/messages/zh-hk.json';
import { getCaseFile } from './casefiles';
import { ACHIEVEMENTS, CERTIFICATION, EXPERIENCE, LANGUAGES, SKILL_GROUPS } from './cv';
import { PROGRAMME, SEMESTERS } from './education';
import { COUNTS, glance } from './glance';
import { bi, formatDate, pick, type Bilingual } from './i18n-text';
import { CONTACTS, PROFILE, SITE, type ContactKind } from './profile';
import { FEATURED_IDS, PROJECTS, buildTimeline, videosNewestFirst, type Project, type Video } from './projects';
import { languageTag, pageUrl } from './seo';
import { embedUrl, parseYouTube, thumbnailUrl } from './youtube';

/// Structured data: what each page says, said once more in the vocabulary of schema.org, so that a search engine or an assistant
/// can take the facts as they are instead of working them out from the layout. One function for each kind of page returns a plain
/// object, and the `StructuredData` component prints it.
/// Everything is composed from the records the pages are made of, and it only repeats what they show. Whatever the records do not
/// hold, such as the length of a video or a photograph of him, is left out and never made up.
/// Each graph can be read on its own. The addresses in `@id` are the same on every page and in both languages, so the person, his
/// diploma and each project stay one thing however many pages speak of them.

// One thing that schema.org has a word for, with its properties.
export type Thing = Record<string, unknown>;

// All the things that one page speaks of.
export interface Graph {
  '@context': string;
  '@graph': Thing[];
}

const PERSON = `${SITE.url}/#person`;
const WEBSITE = `${SITE.url}/#website`;
const COLLEGE = `${SITE.url}/#college`;
const PROGRAMME_ID = `${SITE.url}/#programme`;
const DIPLOMA = `${SITE.url}/#diploma`;
// The languages that can be told apart for certain among a project's tools. The rest of the tools are keywords.
const PROGRAMMING_LANGUAGES = ['TypeScript', 'JavaScript', 'Dart', 'Swift', 'C#', 'Python', 'PHP', 'Java'];

// What is needed to speak one language: the site's own labels, a text of the records, and the marks that hold a line together.
function speak(locale: string) {
  const inChinese = locale === 'zh-hk';
  return {
    t: createTranslator({ locale, messages: inChinese ? zh : en }),
    say: (text: Bilingual) => pick(text, locale),
    // Several facts in one line.
    line: (...facts: string[]) => facts.join(inChinese ? '・' : ' · '),
    // A label and its value, as in "Final CGPA: 3.8".
    labelled: (label: string, value: string) => `${label}${inChinese ? '：' : ': '}${value}`,
    // Whole sentences in a row.
    prose: (sentences: string[]) => sentences.join(inChinese ? '' : ' '),
  };
}

// Drops every property that a record has nothing for, so that nothing is printed empty.
function filled(thing: Thing): Thing {
  return Object.fromEntries(Object.entries(thing).filter(([, value]) => value !== undefined && !(Array.isArray(value) && value.length === 0)));
}

// Puts the things of a page together with the site that the page belongs to.
function graph(...things: Thing[]): Graph {
  const site = {
    '@type': 'WebSite',
    '@id': WEBSITE,
    url: SITE.url,
    name: PROFILE.name.en,
    alternateName: PROFILE.name.zh,
    inLanguage: routing.locales.map(languageTag),
    author: { '@id': PERSON },
  };
  return { '@context': 'https://schema.org', '@graph': [...things, site] };
}

// What every kind of page has in common. `path` is the part of its address that follows the language.
function page(type: string, locale: string, path: string, name: string, description: string): Thing {
  const url = pageUrl(locale, path);
  return { '@type': type, '@id': `${url}#page`, url, name, description, inLanguage: languageTag(locale), isPartOf: { '@id': WEBSITE } };
}

// The way to a page from the CV, for the pages below it. Each step is a name and a path, and the last one is the page itself.
function breadcrumb(locale: string, ...steps: [name: string, path: string][]): Thing {
  const all: [string, string][] = [[speak(locale).t('nav.cv'), ''], ...steps];
  return {
    '@type': 'BreadcrumbList',
    '@id': `${pageUrl(locale, all[all.length - 1][1])}#breadcrumb`,
    itemListElement: all.map(([name, path], index) => ({ '@type': 'ListItem', position: index + 1, name, item: pageUrl(locale, path) })),
  };
}

// Joins a page to its breadcrumb and to the thing it is about.
function pageBelow(crumbs: Thing, about: Thing, mainEntity: Thing): Thing {
  return { ...about, breadcrumb: { '@id': crumbs['@id'] }, mainEntity };
}

// The person in a few words, for the pages that speak of something else.
function personInBrief(locale: string): Thing {
  return {
    '@type': 'Person',
    '@id': PERSON,
    name: PROFILE.name.en,
    alternateName: [PROFILE.name.zh, 'Baldwin'],
    url: pageUrl(locale, ''),
  };
}

// The college, named in full wherever it appears.
function college(locale: string): Thing {
  return { '@type': 'CollegeOrUniversity', '@id': COLLEGE, name: pick(PROGRAMME.institution, locale) };
}

// His diploma, with the results that the pages print beside it.
function diploma(locale: string): Thing {
  const { t, say, line, labelled } = speak(locale);
  return {
    '@type': 'EducationalOccupationalCredential',
    '@id': DIPLOMA,
    name: say(PROGRAMME.title),
    credentialCategory: say(bi('Higher Diploma', '高級文憑')),
    educationalLevel: t('education.qfLevel', { level: PROGRAMME.qfLevel }),
    description: line(
      say(PROGRAMME.graduated),
      labelled(t('cv.cgpa'), PROGRAMME.cgpa.toFixed(1)),
      labelled(t('cv.termGpa'), PROGRAMME.finalTermGpa.toFixed(1)),
    ),
    recognizedBy: college(locale),
  };
}

// The person in full, for the CV: his strongest facts first, then how to reach him, then the evidence.
// The telephone number and the age are left to the page. A certificate of participation is not an award, so it is not called one.
function person(locale: string): Thing {
  const { t, say, line, labelled, prose } = speak(locale);
  const contact = (kind: ContactKind) => CONTACTS.find((entry) => entry.kind === kind)!;
  // The first entry of the record is his present job. Its organisation is written as a name followed by the terms of employment.
  const [job] = EXPERIENCE;
  const [employer] = say(job.organisation).split(/ · |・/);
  return {
    ...personInBrief(locale),
    jobTitle: say(PROFILE.title),
    description: prose(glance().map(say)),
    email: contact('email').label,
    homeLocation: { '@type': 'Place', name: say(PROFILE.location) },
    // The post is a role of its own, because it goes by another title than his profession and has terms worth saying.
    worksFor: {
      '@type': 'OrganizationRole',
      roleName: say(job.role),
      description: line(say(job.period), say(job.organisation)),
      worksFor: { '@type': 'Organization', name: employer },
    },
    alumniOf: college(locale),
    hasCredential: [
      diploma(locale),
      {
        '@type': 'EducationalOccupationalCredential',
        name: say(CERTIFICATION.name),
        credentialCategory: t('cv.certification'),
        description: say(CERTIFICATION.result),
      },
    ],
    award: ACHIEVEMENTS.filter(({ award }) => !/participation/i.test(award.en)).map(({ title, award }) => labelled(say(title), say(award))),
    knowsLanguage: LANGUAGES.map(({ name, level }) => ({ '@type': 'Language', name: say(name), description: say(level) })),
    knowsAbout: SKILL_GROUPS.flatMap((group) => group.items.map(say)),
    sameAs: (['github', 'linkedin', 'youtube'] as const).map((kind) => contact(kind).href),
  };
}

// The word that fits a project best. A public repository makes it source code. One that is private still holds an application,
// but there is no source to point to. A game without a repository is a game, and the rest are coursework of other kinds.
function typeOf(project: Project): string {
  if (project.repos.length > 0) return 'SoftwareSourceCode';
  if (project.coauthored) return 'SoftwareApplication';
  return project.categories.includes('game') ? 'VideoGame' : 'CreativeWork';
}

// Everyone who wrote a project. A co-author goes by the name the page gives, and has no address, as on the page.
function authors(project: Project): Thing[] {
  const him = { '@type': 'Person', '@id': PERSON, name: PROFILE.name.en };
  if (!project.coauthored) return [him];
  const { owner } = project.coauthored;
  return [him, { '@type': 'Person', '@id': `${SITE.url}/#${owner}`, name: owner }];
}

// A project in a few words, for lists.
function projectInBrief(project: Project, locale: string): Thing {
  return {
    '@type': typeOf(project),
    '@id': `${SITE.url}/projects/${project.id}#project`,
    name: pick(project.title, locale),
    url: pageUrl(locale, `/projects/${project.id}`),
    description: pick(project.summary, locale),
    author: authors(project),
  };
}

// The programming languages among a project's tools. The record writes some with a framework or a version, as in "Flutter / Dart"
// and "Java 17".
function programmingLanguages(project: Project): string[] {
  const names = project.tech.flatMap((tool) => tool.split(' / ')).map((name) => name.replace(/ \d+$/, ''));
  return PROGRAMMING_LANGUAGES.filter((language) => names.includes(language));
}

// One recorded demonstration, or nothing if its address is not a video. The record keeps a day in Hong Kong and no hour, so the
// day is written as its first moment there: a date without a time zone would be read in whatever zone the reader is in.
function videoObject(video: Video, project: Project, locale: string): Thing[] {
  const { t, say } = speak(locale);
  const youtube = parseYouTube(video.url);
  if (!youtube) return [];
  const kind = t(`project.${video.kind}`);
  const date = formatDate(video.date, locale);
  return [
    {
      '@type': 'VideoObject',
      name: say(video.title),
      description: say(
        bi(
          `${kind} video for ${project.title.en}, ${date}. ${project.summary.en}`,
          `${project.title.zh}的${kind}影片，${date}。${project.summary.zh}`,
        ),
      ),
      url: `https://www.youtube.com/watch?v=${youtube.id}`,
      // The player's plain address, without the settings that the site's own player adds.
      embedUrl: embedUrl(youtube.id).split('?')[0],
      thumbnailUrl: thumbnailUrl(youtube.id),
      uploadDate: `${video.date}T00:00:00+08:00`,
    },
  ];
}

// The CV: a profile page about one person, with the projects selected for it.
export function cvData(locale: string): Graph {
  const { t } = speak(locale);
  const description = t('meta.cvDescription', { cgpa: PROGRAMME.cgpa, projects: COUNTS.projects, videos: COUNTS.videos });
  return graph({
    ...page('ProfilePage', locale, '', t('meta.cvTitle'), description),
    mainEntity: person(locale),
    hasPart: PROJECTS.filter((project) => FEATURED_IDS.includes(project.id)).map((project) => projectInBrief(project, locale)),
  });
}

// The academic record: his diploma, the programme that led to it, and every course with its grade where one is published.
export function educationData(locale: string): Graph {
  const { t, say, line, labelled } = speak(locale);
  const crumbs = breadcrumb(locale, [t('nav.education'), '/education']);
  const courses = SEMESTERS.flatMap((semester) =>
    semester.courses.map(({ code, name, grade, credits }) =>
      filled({
        '@type': 'Course',
        courseCode: code,
        name: say(name),
        description: line(say(semester.label), ...(grade ? [labelled(t('education.grade'), grade)] : [])),
        numberOfCredits: credits,
        provider: college(locale),
      }),
    ),
  );
  return graph(
    pageBelow(crumbs, page('WebPage', locale, '/education', t('meta.educationTitle'), t('meta.educationDescription')), diploma(locale)),
    {
      '@type': 'EducationalOccupationalProgram',
      '@id': PROGRAMME_ID,
      name: say(PROGRAMME.title),
      identifier: PROGRAMME.code,
      educationalProgramMode: say(PROGRAMME.mode),
      provider: college(locale),
      educationalCredentialAwarded: { '@id': DIPLOMA },
      hasCourse: courses,
    },
    { ...personInBrief(locale), alumniOf: { '@id': COLLEGE }, hasCredential: { '@id': DIPLOMA } },
    crumbs,
  );
}

// The project list: all of them, in the order of the newspaper.
export function projectsData(locale: string): Graph {
  const { t } = speak(locale);
  const crumbs = breadcrumb(locale, [t('nav.projects'), '/projects']);
  const description = t('meta.projectsDescription', { projects: COUNTS.projects, videos: COUNTS.videos });
  return graph(
    pageBelow(crumbs, page('CollectionPage', locale, '/projects', t('meta.projectsTitle'), description), {
      '@type': 'ItemList',
      numberOfItems: PROJECTS.length,
      itemListElement: PROJECTS.map((project, index) => ({ '@type': 'ListItem', position: index + 1, item: projectInBrief(project, locale) })),
    }),
    personInBrief(locale),
    crumbs,
  );
}

// One project in full. Its dates are the first and the last of its own timeline, without those the record marks as uncertain.
// `creditText` is his own account of who did what, AI assistants included, wherever the page has one.
export function projectData(project: Project, locale: string): Graph {
  const { t, say } = speak(locale);
  const path = `/projects/${project.id}`;
  const title = say(project.title);
  const crumbs = breadcrumb(locale, [t('nav.projects'), '/projects'], [title, path]);
  const dates = buildTimeline(project).flatMap((entry) => (entry.type === 'milestone' && entry.milestone.approximate ? [] : [entry.date]));
  const role = getCaseFile(project.id)?.role;
  const source = project.repos.length > 0 && {
    programmingLanguage: programmingLanguages(project),
    codeRepository: project.repos.map((repository) => repository.url),
  };
  return graph(
    pageBelow(
      crumbs,
      page('WebPage', locale, path, title, say(project.summary)),
      filled({
        ...projectInBrief(project, locale),
        alternativeHeadline: say(project.tagline),
        abstract: say(project.summary),
        description: say(project.description),
        creditText: role && say(role),
        dateCreated: dates[dates.length - 1],
        dateModified: dates[0],
        keywords: [...project.categories.map((category) => t(`projects.${category}`)), ...project.tech],
        ...source,
        sameAs: project.live?.url,
        video: videosNewestFirst(project).flatMap((video) => videoObject(video, project, locale)),
      }),
    ),
    personInBrief(locale),
    crumbs,
  );
}
