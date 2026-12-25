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
  // began as the Kaguya companion is now NØXELIA.
  async redirects() {
    const moved = { 'pourrice-ios': 'pourrice', 'gaming-ai-companion': 'vtuberx' };
    return ['en', 'zh-hk'].flatMap((locale) =>
      Object.entries(moved).map(([from, to]) => ({
        source: `/${locale}/projects/${from}`,
        destination: `/${locale}/projects/${to}`,
        permanent: true,
      })),
    );
  },
};

export default withNextIntl(nextConfig);
