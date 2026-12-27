import type { MetadataRoute } from 'next';
import { routing } from '@/i18n/routing';
import { PROJECTS, buildTimeline, getProject, latestFiling } from '@/lib/projects';
import { PAGE_PATHS, languageTag, pageUrl } from '@/lib/seo';

// The date of the newest record on a page: a project's newest timeline entry, or the newest of all for the CV and the project
// list. The education page has no dated record, so it gives no date rather than a made-up one.
function lastModified(path: string): string | undefined {
  if (path === '/education') return undefined;
  const project = getProject(path.replace('/projects/', ''));
  return project ? buildTimeline(project)[0].date : latestFiling(PROJECTS);
}

// Lists every page once in each language, together with its translations.
export default function sitemap(): MetadataRoute.Sitemap {
  return PAGE_PATHS.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: pageUrl(locale, path),
      lastModified: lastModified(path),
      alternates: {
        languages: Object.fromEntries(routing.locales.map((language) => [languageTag(language), pageUrl(language, path)])),
      },
    })),
  );
}
