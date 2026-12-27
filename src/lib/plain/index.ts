import { isLocale, routing, type Locale } from '@/i18n/routing';
import { INVITATION } from '../glance';
import { getProject } from '../projects';
import { PAGE_PATHS, pageUrl, plainUrl } from '../seo';
import { cvPage } from './cv';
import { educationPage } from './education';
import { link, write, type PlainPage } from './markdown';
import { projectPage, projectsPage } from './projects';
import { voice } from './voice';

/// The plain-text edition: every page of the site as clean Markdown, written from the same records as the designed pages. It is
/// for anyone, or anything, that would rather read than look, and it says nothing that the designed pages do not.

// Every page in both languages. `path` is the part of the address that follows the language.
export const PLAIN_PAGES = routing.locales.flatMap((locale) => PAGE_PATHS.map((path) => ({ locale, path })));

// Composes the page that belongs to a path, or nothing if the site has none there.
export function composePage(locale: Locale, path: string): PlainPage | undefined {
  if (path === '') return cvPage(locale);
  if (path === '/education') return educationPage(locale);
  if (path === '/projects') return projectsPage(locale);
  const project = path.startsWith('/projects/') ? getProject(path.slice('/projects/'.length)) : undefined;
  return project && projectPage(project, locale);
}

// Says what the page is, and where its designed version and its translation are.
function opening(what: string, locale: Locale, path: string): string {
  const { either } = voice(locale);
  const translation = locale === 'en' ? 'zh-hk' : 'en';
  const designed = link(either('as a designed page', '設計版網頁'), pageUrl(locale, path));
  const translated = link(either('in Traditional Chinese', '英文純文字版'), plainUrl(translation, path));
  return either(`${what}. It is also available ${designed} and ${translated}.`, `${what}，另有${designed}及${translated}。`);
}

// The finished Markdown of one page, or nothing if the site has no such page.
export function plainPage(locale: string, path: string): string | undefined {
  if (!isLocale(locale)) return undefined;
  const page = composePage(locale, path);
  if (!page) return undefined;
  return write([{ level: 1, text: page.title }, opening(page.what, locale, path), `> ${voice(locale).say(INVITATION)}`, ...page.body]);
}
