// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getRedirectUrl, getRewrittenUrl, unstable_doesMiddlewareMatch, unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';
import { describe, expect, it } from 'vitest';
import nextConfig from '../next.config.mjs';
import { PAGE_PATHS } from './lib/seo';

/// Where an address leads before any page is involved: the language redirect, the plain-text addresses and the old names.

// The rule is read from the file, because importing the proxy would start next-intl. It is then read as JavaScript reads it, so that a
// backslash too few fails here and not on the live site.
const [, written] = readFileSync(join(process.cwd(), 'src', 'proxy.ts'), 'utf8').match(/matcher: \['(.+)'\]/) ?? [];
const matcher = [JSON.parse(`"${written}"`) as string];

// Whether an address goes through the language redirect.
const isRedirected = (url: string) => unstable_doesMiddlewareMatch({ config: { matcher }, nextConfig, url });

// What next.config.mjs does with an address, for a browser or for a program that asks for Markdown.
const answer = (path: string, accept = 'text/html') =>
  unstable_getResponseFromNextConfig({ url: `https://www.test-plus.work${path}`, nextConfig, headers: { accept } });

describe('addresses', () => {
  it('without a language are sent to one', () => {
    expect(['/', ...PAGE_PATHS.filter(Boolean), '/nothing', '/energy'].filter((path) => !isRedirected(path))).toEqual([]);
  });

  it('with a language, with a dot, or of Next’s own are served as they are', () => {
    const pages = PAGE_PATHS.flatMap((path) => [`/en${path}`, `/zh-hk${path}`]);
    expect([...pages, '/en.md', '/llms.txt', '/robots.txt', '/images/wall/wide.webp', '/_next/static/chunk.js'].filter(isRedirected)).toEqual([]);
  });

  it('ending in .md lead to the plain-text edition', async () => {
    for (const path of PAGE_PATHS) {
      expect(getRewrittenUrl(await answer(`/zh-hk${path}.md`))).toBe(`https://www.test-plus.work/plain/zh-hk${path}`);
    }
  });

  it('give Markdown to a program that asks for it, and the designed page to a browser', async () => {
    const browser = 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8';
    for (const path of ['', '/education', '/projects/pourrice']) {
      expect(getRewrittenUrl(await answer(`/en${path}`, 'text/markdown, text/html;q=0.8'))).toBe(`https://www.test-plus.work/plain/en${path}`);
      expect(getRewrittenUrl(await answer(`/en${path}`, browser))).toBeNull();
    }
  });

  it('that were renamed still work, as pages and as plain text', async () => {
    for (const ending of ['', '.md']) {
      expect(getRedirectUrl(await answer(`/en/projects/pourrice-ios${ending}`))).toBe(`https://www.test-plus.work/en/projects/pourrice${ending}`);
      expect(getRedirectUrl(await answer(`/zh-hk/projects/gaming-ai-companion${ending}`))).toBe(`https://www.test-plus.work/zh-hk/projects/vtuberx${ending}`);
    }
    expect(getRedirectUrl(await answer('/plain/en/education'))).toBe('https://www.test-plus.work/en/education.md');
  });

  it('of plain text without a language lead to the English edition', async () => {
    expect(getRedirectUrl(await answer('/index.md'))).toBe('https://www.test-plus.work/en.md');
    for (const path of PAGE_PATHS.filter(Boolean)) expect(getRedirectUrl(await answer(`${path}.md`)), path).toBe(`https://www.test-plus.work/en${path}.md`);
    for (const path of ['/en.md', '/zh-hk.md', '/en/projects.md', '/zh-hk/projects/pourrice.md']) expect(getRedirectUrl(await answer(path)), path).toBeNull();
  });
});
