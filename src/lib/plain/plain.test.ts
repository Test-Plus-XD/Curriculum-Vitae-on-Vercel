import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { GET, generateStaticParams } from '@/app/plain/[...path]/route';
import sitemap from '@/app/sitemap';
import { CASE_FILES } from '../casefiles';
import { EXPERIENCE } from '../cv';
import { INVITATION, WISH } from '../glance';
import { pick } from '../i18n-text';
import { SITE, getAge } from '../profile';
import { PROJECTS, buildTimeline } from '../projects';
import { PAGE_PATHS, alternates, pageUrl, plainUrl } from '../seo';
import { PLAIN_PAGES, plainPage } from './index';
import { llmsFull, llmsIndex } from './llms';
import { escapeText, fence, link } from './markdown';

/// Checks what a reader of the plain-text edition would trip over: a missing page, a dead link, a stray symbol, a doubled heading,
/// a broken sentence, or anything that ought to stay private.

// Every page with its finished text, and the same with the two files that stand for the whole site.
const PAGES = PLAIN_PAGES.map(({ locale, path }) => ({ locale, path, name: `/${locale}${path}.md`, text: plainPage(locale, path) ?? '' }));
const FILES = [
  ...PAGES,
  { locale: 'en' as const, name: '/llms.txt', text: llmsIndex() },
  { locale: 'en' as const, name: '/llms-full.txt', text: llmsFull() },
];

// A text without its code samples, which are quoted exactly and follow their own rules.
function prose(text: string): string {
  return text.replace(/^(`{3,}).*\n[\s\S]*?\n\1$/gm, '');
}

// The target of every link and picture. In prose a closing bracket is always escaped, so only a real link can match.
function addresses(text: string): string[] {
  return Array.from(prose(text).matchAll(/(?<!\\)\]\(([^)]*)\)/g), (match) => match[1]);
}

// The words that a reader sees, without the addresses behind the links.
function words(text: string): string {
  return prose(text).replace(/(?<!\\)\]\([^)]*\)/g, ']');
}

// Every piece of a text that a pattern catches, so that a failing test names the piece and not the whole page.
function caught(text: string, pattern: RegExp): string[] {
  return Array.from(text.matchAll(pattern), (match) => match[0].trim());
}

// Every heading with its level and the text beneath it, up to the next heading.
function headings(text: string): { level: number; title: string; content: string }[] {
  const parts = prose(text).split(/^(#{1,6}) (.+)$/m).slice(1);
  return parts.flatMap((marks, index) => (index % 3 === 0 ? [{ level: marks.length, title: parts[index + 1], content: parts[index + 2].trim() }] : []));
}

describe('plain-text pages', () => {
  it('exist in both languages for every page of the site', () => {
    expect(PAGE_PATHS).toHaveLength(3 + PROJECTS.length);
    expect(PAGES).toHaveLength(PAGE_PATHS.length * 2);
    for (const { name, text } of PAGES) {
      expect(text, name).toMatch(/^# \S/);
      expect(text.length, name).toBeGreaterThan(500);
    }
  });

  it('exist for nothing else', () => {
    for (const path of ['/nothing', '/projects/nothing', '/projects/', '/']) expect(plainPage('en', path), path).toBeUndefined();
    expect(plainPage('fr', '')).toBeUndefined();
  });

  it('open by saying where the designed page and the translation are', () => {
    for (const { locale, path, name, text } of PAGES) {
      const opening = text.split('\n\n')[1];
      expect(opening, name).toContain(`](${pageUrl(locale, path)})`);
      expect(opening, name).toContain(`](${plainUrl(locale === 'en' ? 'zh-hk' : 'en', path)})`);
    }
  });

  it('say on the CV and in the index what kind of job he is looking for', () => {
    for (const { locale, name, text } of FILES.filter((file) => /^\/(?:en|zh-hk)\.md$|llms/.test(file.name))) {
      // The facts leave out his name, because the line above them has just given it.
      expect(text, name).toContain(pick(WISH.sentence, locale).replace(/^Baldwin (?:is )?/, '').replace(/^looking/, 'Looking'));
    }
  });

  it('carry the invitation once, word for word', () => {
    for (const { locale, name, text } of FILES) expect(text.split(pick(INVITATION, locale)), name).toHaveLength(2);
  });

  it('list every project, linked to its own page', () => {
    for (const { locale, name, text } of FILES.filter((file) => /^\/(?:en|zh-hk|en\/projects|zh-hk\/projects)\.md$|llms/.test(file.name))) {
      for (const project of PROJECTS) {
        expect(text, `${name}: ${project.id}`).toContain(escapeText(pick(project.title, locale)));
        expect(addresses(text), `${name}: ${project.id}`).toContain(plainUrl(locale, `/projects/${project.id}`));
      }
    }
  });

  it('link to every video, repository, picture and permalink of a project', () => {
    for (const { locale, path, name, text } of PAGES.filter((page) => page.path.startsWith('/projects/'))) {
      const project = PROJECTS.find(({ id }) => path === `/projects/${id}`)!;
      const file = CASE_FILES[project.id];
      const expected = [
        ...project.videos.map((video) => video.url),
        ...project.repos.map((repository) => repository.url),
        ...(file?.exhibits ?? []).map((exhibit) => `${SITE.url}${exhibit.src}`),
        ...(file?.excerpts ?? []).map((excerpt) => excerpt.url),
      ];
      for (const address of expected) expect(addresses(text), `${name} in ${locale}`).toContain(address);
    }
  });
});

describe('plain-text links', () => {
  it('are always complete addresses', () => {
    for (const { name, text } of FILES) {
      expect(addresses(text).length, name).toBeGreaterThan(0);
      for (const address of addresses(text)) expect(address, name).toMatch(/^(?:https:\/\/[^\s()]+|mailto:\S+|tel:\+\d+)$/);
    }
  });

  it('never lead to a part of the site that does not exist', () => {
    const own = new Set([
      ...PLAIN_PAGES.flatMap(({ locale, path }) => [pageUrl(locale, path), plainUrl(locale, path)]),
      `${SITE.url}/llms.txt`,
      `${SITE.url}/llms-full.txt`,
    ]);
    for (const { name, text } of FILES) {
      for (const address of addresses(text).filter((target) => target.startsWith(SITE.url))) {
        const picture = join(process.cwd(), 'public', address.slice(SITE.url.length));
        expect(own.has(address) || existsSync(picture), `${name}: ${address}`).toBe(true);
      }
    }
  });
});

describe('plain-text copy', () => {
  it('has no decoration: no Cyrillic, drawn symbols, emoji or Morse', () => {
    for (const { name, text } of FILES) {
      expect(caught(words(text), /\p{Script=Cyrillic}|\p{Extended_Pictographic}|[\u2190-\u21ff\u2500-\u27bf\u2b00-\u2bff]/gu), name).toEqual([]);
      expect(caught(words(text), /(?:(?:^|\s)[.·•\-–—]{1,6}(?=\s)){3}/gm), name).toEqual([]);
    }
  });

  it('has no leftover placeholder, broken sentence or HTML', () => {
    for (const { name, text } of FILES) {
      expect(caught(prose(text), /\bundefined\b|\bnull\b|\bNaN\b|\[object \w+|\bN\/A\b|\{\w+\}/g), name).toEqual([]);
      // Two stops in a row, or a label with nothing after it that does not introduce a list.
      expect(caught(prose(text), /.{0,20}(?:[.!?]\.(?=\s|$)|。。|[：:] *$(?!\n\n- ))/gm), name).toEqual([]);
      expect(caught(prose(text), /(?<!\\)<.{0,20}|\r/g), name).toEqual([]);
    }
  });

  it('gives every heading its own content, and never prints one twice', () => {
    for (const { name, text } of PAGES) {
      const all = headings(text);
      expect(new Set(all.map(({ title }) => title)).size, name).toBe(all.length);
      all.forEach(({ level, title, content }, index) => {
        if (!content) expect(all[index + 1]?.level, `${name}: ${title}`).toBeGreaterThan(level);
      });
    }
  });

  it('quotes every excerpt exactly', () => {
    for (const { path, name, text } of PAGES.filter((page) => page.path.startsWith('/projects/'))) {
      for (const excerpt of CASE_FILES[path.slice('/projects/'.length)]?.excerpts ?? []) {
        expect(text, name).toContain(`\n${excerpt.code.replace(/\r\n/g, '\n').trimEnd()}\n`);
      }
    }
  });

  it('uses British spelling in English', () => {
    for (const { name, text } of FILES.filter(({ locale }) => locale === 'en')) {
      const american = /\b(color|center|organization|organize|program\b|behavior|labeled|labeling|modeled|enrollment|optimize|analyze)\b/gi;
      expect(caught(words(text), american), name).toEqual([]);
    }
  });
});

describe('plain-text privacy', () => {
  // Every word with a capital letter or a digit in the account of the current job, apart from its dates. The clients stay unnamed and
  // uncounted, and a name or a number would show up as a new word here: look at it before adding it.
  const KNOWN = new Set(
    [
      'Since Supporting From Used HKT PCCW Group Primetech Hong Kong Chinese Microsoft Configuration Manager SCCM Teams',
      'Windows 11 Enterprise 24H2 BeyondTrust KML Google My Maps PowerShell',
    ].flatMap((line) => line.split(' ')),
  );

  it('gives the age, and never the year of birth', () => {
    const born = new Date().getFullYear() - getAge();
    for (const { name, text } of FILES) expect(caught(text, new RegExp(`\\b(?:${born}|${born - 1})\\b`, 'g')), name).toEqual([]);
    expect(plainPage('en', '')).toContain(`aged ${getAge()}`);
    expect(plainPage('zh-hk', '')).toContain(`${getAge()} 歲`);
  });

  it('names no client of the current job, and gives no head count', () => {
    for (const { locale, name, text } of PAGES.filter(({ path }) => path === '')) {
      const job = headings(text).find(({ title }) => title === pick(EXPERIENCE[0].role, locale))!;
      const dates = /20\d\d年|\d{1,2}月|\b20\d\d\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b|\bPresent\b/g;
      const notable = caught(job.content.replace(dates, ''), /[A-Za-z0-9]+/g).filter((word) => /[A-Z0-9]/.test(word));
      expect(notable.length, name).toBeGreaterThan(0);
      expect(notable.filter((word) => !KNOWN.has(word)), name).toEqual([]);
    }
  });

  it('links only the repositories that the records publish, and shows nothing from a private one', () => {
    const repository = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+/g;
    const published = new Set([SITE.source, ...PROJECTS.flatMap(({ repos }) => repos.map(({ url }) => url))].flatMap((url) => url.match(repository) ?? []));
    for (const { name, text } of FILES) for (const address of text.match(repository) ?? []) expect(published.has(address), `${name}: ${address}`).toBe(true);
    for (const { id, coauthored } of PROJECTS.filter((project) => project.coauthored?.visibility === 'private')) {
      expect(plainPage('en', `/projects/${id}`)).toContain(`belongs to ${coauthored!.owner} and is private`);
      expect(plainPage('zh-hk', `/projects/${id}`)).toContain(`屬 ${coauthored!.owner} 所有，並不公開`);
      for (const locale of ['en', 'zh-hk']) expect(plainPage(locale, `/projects/${id}`)).not.toMatch(/```|!\[|github\.com/);
    }
  });
});

describe('llms.txt', () => {
  const [head, ...sections] = llmsIndex().split(/^## /m);

  it('opens with one title and a summary, as the format asks', () => {
    expect(head).toMatch(/^# \S.*\n\n> \S.*\n\n/);
    expect(llmsIndex().match(/^# /gm)).toHaveLength(1);
    expect(llmsIndex()).not.toMatch(/^#{3,} /m);
  });

  it('holds nothing but links under its sections', () => {
    expect(sections.length).toBeGreaterThan(2);
    for (const section of sections) {
      const [title, ...entries] = section.split('\n').filter(Boolean);
      expect(entries.length, title).toBeGreaterThan(0);
      for (const entry of entries) expect(entry, title).toMatch(/^- \[[^\]]+\]\(https:\/\/[^\s()]+\)(?:: \S.*)?$/);
    }
  });
});

describe('llms-full.txt', () => {
  it('holds the whole English edition under one title', () => {
    const all = headings(llmsFull());
    expect(all.filter(({ level }) => level === 1)).toHaveLength(1);
    const chapters = all.filter(({ level }) => level === 2).map(({ title }) => title);
    expect(chapters).toEqual(PAGE_PATHS.map((path) => headings(plainPage('en', path)!)[0].title));
  });
});

describe('addresses', () => {
  // Asks the route for a page as the rewrites in next.config.mjs do.
  const ask = (...path: string[]) => GET(new Request('https://localhost/'), { params: Promise.resolve({ path }) });

  it('answer with Markdown, its language and the designed page it belongs to', async () => {
    const response = await ask('zh-hk', 'projects', 'pourrice');
    expect(response.status).toBe(200);
    expect(Object.fromEntries(response.headers)).toEqual({
      'content-type': 'text/markdown; charset=utf-8',
      'content-language': 'zh-HK',
      vary: 'Accept',
      link: `<${SITE.url}/zh-hk/projects/pourrice>; rel="canonical"`,
    });
    expect(await response.text()).toBe(plainPage('zh-hk', '/projects/pourrice'));
  });

  it('answer with a plain 404 where the site has no page', async () => {
    for (const path of [['fr'], ['en', 'nothing'], ['en', 'projects', 'nothing'], ['en', 'projects', 'pourrice', 'more']]) {
      const response = await ask(...path);
      expect(response.status, path.join('/')).toBe(404);
      expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    }
  });

  it('are written ahead of time for every page', async () => {
    const written = await Promise.all(generateStaticParams().map(async ({ path }) => (await ask(...path)).text()));
    expect(written).toEqual(PAGES.map(({ text }) => text));
  });

  it('are announced by the designed page', () => {
    expect(alternates('zh-hk', '/education')).toEqual({
      canonical: '/zh-hk/education',
      languages: { 'en-GB': '/en/education', 'zh-HK': '/zh-hk/education', 'x-default': '/en/education' },
      types: { 'text/markdown': '/zh-hk/education.md' },
    });
  });

  it('are listed in the sitemap once per language, dated by the newest record', () => {
    const entries = new Map(sitemap().map((entry) => [entry.url, entry]));
    expect([...entries.keys()].sort()).toEqual(PLAIN_PAGES.map(({ locale, path }) => pageUrl(locale, path)).sort());
    expect(sitemap()).toHaveLength(entries.size);
    for (const project of PROJECTS) {
      expect(entries.get(pageUrl('zh-hk', `/projects/${project.id}`))?.lastModified, project.id).toBe(buildTimeline(project)[0].date);
    }
    for (const entry of entries.values()) expect(Object.keys(entry.alternates?.languages ?? {}).sort()).toEqual(['en-GB', 'zh-HK']);
  });
});

describe('Markdown writer', () => {
  it('escapes what Markdown would act on, and nothing else', () => {
    expect(escapeText('C# and head=one2one(nms=False), small_fish, 3 * 4, R&D, 95%')).toBe('C# and head=one2one(nms=False), small_fish, 3 * 4, R&D, 95%');
    expect(escapeText('*bold* _soft_ `code` [text](address) <b> ~~gone~~ &amp;')).toBe(
      '\\*bold\\* \\_soft\\_ \\`code\\` \\[text\\](address) \\<b> \\~\\~gone\\~\\~ \\&amp;',
    );
    expect(['# a', '- a', '+ a', '* a', '> a', '1. a', '---', 'a #', '+852 6701', '#4', '2.5', 'C#'].map(escapeText)).toEqual(
      ['\\# a', '\\- a', '\\+ a', '\\* a', '\\> a', '1\\. a', '\\---', 'a \\#', '+852 6701', '#4', '2.5', 'C#'],
    );
  });

  it('gives back the same words once the escapes are read', async () => {
    const marks = fc.string({ unit: fc.constantFrom('a', '1', ' ', '\n', '\\', '`', '*', '_', '[', ']', '(', ')', '<', '>', '~', '&', ';', '#', '-', '+', '.', '字') });
    await fc.assert(
      fc.property(marks, (text) => {
        expect(escapeText(text).replace(/\\([!-/:-@[-`{-~])/g, '$1')).toBe(text.replace(/\s+/g, ' ').trim());
      }),
    );
  });

  it('never lets a code sample close its own fence', async () => {
    const code = fc.string({ unit: fc.constantFrom('`', '\n', ' ', 'a'), maxLength: 60 });
    await fc.assert(
      fc.property(code, (sample) => {
        const lines = fence(sample, 'text').split('\n');
        const marks = lines[lines.length - 1];
        expect(lines[0]).toBe(`${marks}text`);
        for (const line of lines.slice(1, -1)) expect(line).not.toContain(marks);
      }),
    );
  });

  it('keeps an address with spaces or brackets in one piece', () => {
    expect(link('A (b)', 'https://example.com/a b(c)')).toBe('[A (b)](https://example.com/a%20b%28c%29)');
  });
});
