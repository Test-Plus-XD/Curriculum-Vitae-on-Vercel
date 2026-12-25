import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { act, render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ComponentType, ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL_MOTION, REDUCED_MOTION, gsap } from '@/lib/gsap';
import { PROJECT_IDS } from '@/lib/projects';
import en from '@/messages/en.json';
import zh from '@/messages/zh-hk.json';
import OrbitDiagram from '../OrbitDiagram';
import PosterArt from '../PosterArt';
import { REPO_POSTERS } from '../posters';
import Label from './Label';
import AbstractStage, { type AbstractSelector } from './stage';

/// Every drawing has to read well as text: its HTML holds one sentence that says what it shows and none of the loose words
/// printed inside it, and the browser then draws those words before anything tries to move them.

type Drawing = ComponentType<{ locale: string }>;

const LOCALES = [
  ['en', en],
  ['zh-hk', zh],
] as const;

// Loads the animated abstract of one project straight from its file, past the lazy loading of the index.
const loadWork = async (id: string): Promise<Drawing> => (await import(`./works/${id}.tsx`)).default;

// Puts a drawing inside the translations that the pages give it.
function withMessages(drawing: ReactElement, locale: string = 'en') {
  return (
    <NextIntlClientProvider locale={locale} messages={locale === 'en' ? en : zh} timeZone="Asia/Hong_Kong">
      {drawing}
    </NextIntlClientProvider>
  );
}

// The page as the server sends it, before any script runs.
function serverPage(drawing: ReactElement, locale?: string): HTMLElement {
  const page = document.createElement('div');
  page.innerHTML = renderToString(withMessages(drawing, locale));
  return page;
}

// The words of a piece of page, one space between them.
const words = (element: Element | null) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

// Checks that a drawing says what it shows exactly once, in a sentence that is really in the document, and returns it.
function expectOneSentence(page: HTMLElement, name: string): string {
  const sentences = page.querySelectorAll('p.sr-only');
  expect(sentences, name).toHaveLength(1);
  expect(words(sentences[0]).length, name).toBeGreaterThan(30);
  expect(page.innerHTML.split(sentences[0].innerHTML), `${name}: said once`).toHaveLength(2);
  expect(sentences[0].closest('[aria-hidden]'), name).toBeNull();
  expect(page.querySelector('svg')?.getAttribute('aria-hidden'), name).toBe('true');
  return words(sentences[0]);
}

// Answers media queries as a browser with or without reduced motion would, since jsdom answers none.
function setMotion(query: string) {
  vi.stubGlobal('matchMedia', (asked: string) => ({
    matches: asked === query,
    media: asked,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

beforeEach(() => setMotion(REDUCED_MOTION));

describe.each(LOCALES)('drawings as text (%s)', (locale) => {
  it('sends every abstract as its sentence and its caption, and nothing else to read', async () => {
    for (const id of PROJECT_IDS) {
      const Work = await loadWork(id);
      const page = serverPage(<Work locale={locale} />, locale);
      const sentence = expectOneSentence(page, id);
      expect(page.querySelectorAll('text'), id).toHaveLength(0);
      expect(words(page), id).toBe(`${sentence}${words(page.querySelector('figcaption'))}`);
    }
  });

  it('sends every poster as its sentence alone', () => {
    for (const [id, Poster] of Object.entries(REPO_POSTERS)) {
      const page = serverPage(<Poster locale={locale} />, locale);
      const sentence = expectOneSentence(page, id);
      expect(page.querySelectorAll('text'), id).toHaveLength(0);
      expect(words(page), id).toBe(sentence);
    }
  });

  it('draws the labels in the browser, reduced motion or not', async () => {
    for (const [id, Poster] of Object.entries(REPO_POSTERS)) {
      const { container, unmount } = render(withMessages(<Poster locale={locale} />, locale));
      expect(container.querySelectorAll('svg text').length, id).toBeGreaterThan(0);
      unmount();
    }
    for (const id of PROJECT_IDS) {
      const Work = await loadWork(id);
      const { container, unmount } = render(withMessages(<Work locale={locale} />, locale));
      expect(container.querySelectorAll('svg text').length, id).toBeGreaterThan(0);
      unmount();
    }
  });
});

describe('labels', () => {
  const system = <OrbitDiagram core="Core" services={[{ label: 'Service' }]} clients={[{ label: 'Client', sub: 'Language' }]} />;

  it('are missing from the server’s orbit diagram and generated poster, and drawn in the browser', () => {
    expect(words(serverPage(system))).toBe('');
    expect(words(serverPage(<PosterArt seed="pourrice" label="" />))).toBe('');
    expect(words(serverPage(<PosterArt seed="pourrice" label="A sun behind a wedge." />))).toBe('A sun behind a wedge.');
    expect(words(render(withMessages(system)).container)).toBe('CoreServiceClientLanguage');
    expect(words(render(<PosterArt seed="pourrice" label="" />).container)).toBe('POURRICE');
  });

  it('are in place before a stage builds its loop, when React takes over the server’s HTML', async () => {
    setMotion(FULL_MOTION);
    const found: number[] = [];
    const build = (select: AbstractSelector) => {
      found.push(select('.word').length);
      return gsap.timeline().fromTo(select('.word'), { opacity: 0 }, { opacity: 1, duration: 1 });
    };
    const stage = withMessages(
      <AbstractStage label="A word in a box." caption="A word." build={build}>
        <rect width="640" height="360" fill="#fff" />
        <Label className="word">Word</Label>
      </AbstractStage>,
    );
    const page = document.createElement('div');
    page.innerHTML = renderToString(stage);
    document.body.append(page);
    const complaints: unknown[] = [];
    const root = await act(async () => hydrateRoot(page, stage, { onRecoverableError: (error) => complaints.push(error) }));
    expect(found).toEqual([1]);
    expect(complaints).toEqual([]);
    expect(page.querySelector('.word')?.textContent).toBe('Word');
    await act(async () => root.unmount());
    page.remove();
  });

  // A plain <text> would be back in the HTML at once, and nothing on the screen would show it.
  it('are used for every word of every drawing', () => {
    const components = join(process.cwd(), 'src', 'components');
    const folders = [join('abstracts', 'works'), 'posters'];
    const files = [...folders.flatMap((folder) => readdirSync(join(components, folder)).map((name) => join(folder, name))), 'PosterArt.tsx', 'OrbitDiagram.tsx'];
    for (const file of files) expect(readFileSync(join(components, file), 'utf8'), file).not.toMatch(/<text[\s>]/);
  });
});
