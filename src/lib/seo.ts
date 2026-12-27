import type { Metadata } from 'next';
import { routing } from '@/i18n/routing';
import { SITE } from './profile';
import { PROJECT_IDS } from './projects';

/// The addresses of the site. Each page exists in both languages, and each of those exists twice: as the designed page, and as
/// plain Markdown at the same address with .md added.

// Every page, as the part of its address that follows the language. The CV itself is the empty path.
export const PAGE_PATHS = ['', '/education', '/projects', ...PROJECT_IDS.map((id) => `/projects/${id}`)];

// The language tag that browsers and search engines expect for one of the site's locales.
export function languageTag(locale: string): string {
  return locale === 'zh-hk' ? 'zh-HK' : 'en-GB';
}

// The full address of a designed page.
export function pageUrl(locale: string, path: string): string {
  return `${SITE.url}/${locale}${path}`;
}

// The full address of the same page as Markdown.
export function plainUrl(locale: string, path: string): string {
  return `${pageUrl(locale, path)}.md`;
}

// The canonical address of a page, its translations and its Markdown version, for the page's <head>.
export function alternates(locale: string, path: string): Metadata['alternates'] {
  return {
    canonical: `/${locale}${path}`,
    languages: {
      ...Object.fromEntries(routing.locales.map((language) => [languageTag(language), `/${language}${path}`])),
      'x-default': `/${routing.defaultLocale}${path}`,
    },
    types: { 'text/markdown': `/${locale}${path}.md` },
  };
}
