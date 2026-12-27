import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEMESTERS } from '@/lib/education';
import { STILL_EDITION } from '@/lib/gsap';
import { PROJECTS } from '@/lib/projects';
import messages from '@/messages/en.json';
import ProjectsGazette from './ProjectsGazette';
import SemesterTrack from './SemesterTrack';
import Scatter from './fx/Scatter';

// The gate marks the page before any script of the site runs, and the marks are read once.
vi.hoisted(() => document.documentElement.setAttribute('data-still', ''));
// A page change needs the router, which has no part in this.
vi.mock('./transition/TransitionLink', () => ({ default: ({ children }: { children: ReactNode }) => <a href="#top">{children}</a> }));

// Answers media queries as a wide window would, since jsdom answers none.
beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(min-width: 0px)', media: query, addEventListener: () => {}, removeEventListener: () => {} }));
});

// Draws a part of the site as a browser driven by a program gets it, without ever scrolling.
function draw(part: ReactNode) {
  const { container } = render(
    <NextIntlClientProvider locale="en" messages={messages}>
      {part}
    </NextIntlClientProvider>,
  );
  return container;
}

describe('the still edition', () => {
  it.each([
    ['sections of the CV and the case studies', <Scatter key="sections">{['One', 'Two'].map((word) => <p key={word}>{word}</p>)}</Scatter>],
    ['the semesters', <SemesterTrack key="semesters" semesters={SEMESTERS} />],
    ['the newspaper', <ProjectsGazette key="newspaper" projects={PROJECTS} facts={{}} issueDate="2026-05-01" />],
  ])('shows %s without waiting for a scroll that never comes', (_name, part) => {
    expect(STILL_EDITION).toBe(true);
    const container = draw(part);
    expect(container.textContent!.length).toBeGreaterThan(5);
    for (const root of container.querySelectorAll('[data-fx-hide]')) expect(root.classList).toContain('fx-ready');
    for (const element of container.querySelectorAll<HTMLElement>('[style]')) expect(element.style.opacity, element.className).not.toBe('0');
  });
});
