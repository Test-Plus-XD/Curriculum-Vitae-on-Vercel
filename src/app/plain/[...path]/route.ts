import { PLAIN_PAGES, plainPage } from '@/lib/plain';
import { languageTag, pageUrl } from '@/lib/seo';

/// Answers the .md addresses, and any page requested as text/markdown. The rewrites in next.config.mjs lead here, because a folder
/// name cannot hold both a variable part and the ending ".md". The /plain address itself is not public: it redirects to the .md one.

// The pages are written ahead of time, and again once a day because the age on the CV is computed.
export const dynamic = 'force-static';
export const revalidate = 86400;

// Lists every page in both languages, so that all of them are written ahead of time.
export function generateStaticParams() {
  return PLAIN_PAGES.map(({ locale, path }) => ({ path: `${locale}${path}`.split('/') }));
}

// Sends one page as Markdown, or a short plain 404 where the site has no page.
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const [locale, ...rest] = (await params).path;
  const path = rest.map((part) => `/${part}`).join('');
  const page = plainPage(locale, path);
  if (!page) return new Response('Not found\n', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(page, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Language': languageTag(locale),
      // The same address gives a browser the designed page, so a cache must never hand it this answer. The designed page cannot carry the
      // same line, because Next writes its own; there the worst that can happen is that a program gets the designed page.
      Vary: 'Accept',
      Link: `<${pageUrl(locale, path)}>; rel="canonical"`,
    },
  });
}
