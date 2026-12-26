import createNextIntlPlugin from 'next-intl/plugin';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const withNextIntl = createNextIntlPlugin();
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {
    root: projectRoot,
  },
  // Keep old links working: the Swift iOS app is now part of the Pour Rice case study, and the VTuber project that
  // began as the Kaguya companion is now NØXELIA. Their plain-text pages moved with them. The folder that writes those pages is not
  // an address of its own, so it leads back to the public one.
  async redirects() {
    const moved = { 'pourrice-ios': 'pourrice', 'gaming-ai-companion': 'vtuberx' };
    const renamed = ['en', 'zh-hk'].flatMap((locale) =>
      Object.entries(moved).flatMap(([from, to]) =>
        ['', '.md'].map((ending) => ({
          source: `/${locale}/projects/${from}${ending}`,
          destination: `/${locale}/projects/${to}${ending}`,
          permanent: true,
        })),
      ),
    );
    return [
      ...renamed,
      { source: '/plain/:path(.*)', destination: '/:path.md', permanent: true },
      // Markdown asked for without saying in which language is the English one.
      { source: '/index.md', destination: '/en.md', permanent: false },
      { source: '/:page(education|projects|projects/[\\w-]+).md', destination: '/en/:page.md', permanent: false },
    ];
  },
  // Every page is also written as Markdown, in src/app/plain. It answers at the page's address with .md added, and at the page's own
  // address when the request asks for Markdown, which browsers never do.
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/:path(.*).md', destination: '/plain/:path' },
        {
          source: '/:locale(en|zh-hk)/:path*',
          has: [{ type: 'header', key: 'accept', value: '(.*)text/markdown(.*)' }],
          destination: '/plain/:locale/:path*',
        },
      ],
    };
  },
};

export default withNextIntl(nextConfig);
