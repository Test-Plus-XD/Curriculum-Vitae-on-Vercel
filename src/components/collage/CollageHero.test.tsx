import { act, render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL_MOTION, ScrollTrigger, gsap } from '@/lib/gsap';
import messages from '@/messages/en.json';
import CollageHero from './CollageHero';
import { PRESS_EVENT } from './press';

// A page change needs the router, which has no part in this.
vi.mock('../transition/TransitionLink', () => ({ default: ({ children }: { children: ReactNode }) => <a href="#top">{children}</a> }));

const poster = {
  label: 'Poster',
  name: 'Ada',
  above: [{ text: 'AD', fit: 2, seed: 1, lead: 1 }],
  below: [{ text: 'A', fit: 1, seed: 2, lead: 0 }],
  seal: ['一', '二', '三'] as [string, string, string],
  title: 'Developer',
  typed: 'Typed',
  cue: 'My CV',
  projects: { label: 'My projects', page: 'Projects' },
  dragHint: 'Drag',
  notice: { label: 'Wanted', text: 'Work' },
  entry: { word: 'dada', sound: 'da', kind: 'n.', one: 'One', two: 'Two', example: 'Example', three: 'Three' },
  beat: 'da',
};

// Answers media queries as a wide window with full motion would. The watchers of the browser, which jsdom does not have, never report.
beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === FULL_MOTION, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
  for (const watcher of ['IntersectionObserver', 'ResizeObserver']) {
    vi.stubGlobal(watcher, function () {
      return { observe: () => {}, disconnect: () => {} };
    });
  }
});
afterEach(() => vi.unstubAllGlobals());

// How far something shows, from its own style and the styles of everything that it stands in.
function shown(element: Element | null): number {
  let strength = 1;
  for (let part = element as HTMLElement | null; part; part = part.parentElement) {
    if (part.style.visibility === 'hidden') return 0;
    strength *= part.style.opacity === '' ? 1 : Number(part.style.opacity);
  }
  return strength;
}

describe('the landing poster', () => {
  it('makes its entrance without a name chop too, as in Chinese', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <NextIntlClientProvider locale="zh-hk" messages={messages}>
        <CollageHero {...poster} seal={null} />
      </NextIntlClientProvider>,
    );
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('takes the impression where the type belongs, even while the wedge is throwing it about', () => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <CollageHero {...poster} />
      </NextIntlClientProvider>,
    );
    const type = container.querySelector<HTMLElement>('.lead-type')!;
    gsap.set(type.closest('[data-scatter]'), { x: 200, y: 1000 });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return (this === type ? new DOMRect(300, 1200, 100, 120) : new DOMRect(0, 0, 1000, 800)) as DOMRect;
    });
    act(() => void type.dispatchEvent(new Event(PRESS_EVENT, { bubbles: true })));
    vi.restoreAllMocks();
    const { left, top } = container.querySelector<HTMLElement>('.impression')!.style;
    expect([left, top]).toEqual(['15%', '32.5%']);
  });

  it('has everything back in place after a trip to the CV and up again', () => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <CollageHero {...poster} />
      </NextIntlClientProvider>,
    );
    const scene = ScrollTrigger.getAll().find((trigger) => trigger.trigger === container.querySelector('.collage-hero'))?.animation;
    expect(scene).toBeDefined();
    const parts = ['[data-half="above"]', '[data-half="below"]', '.hero-role', '.hero-scraps', '.hero-press', '.hero-foot', '.hero-impressions'].map((name) => container.querySelector(name));
    const before = parts.map(shown);
    expect(Math.min(...before)).toBeGreaterThan(0.99);
    // Twice, because a value that GSAP has recorded wrongly shows only on the way back. In between the scene is measured afresh, as after a
    // change of the window's size.
    for (const again of [false, true]) {
      if (again) scene!.revert({ kill: false } as unknown as gsap.TimelineVars).invalidate();
      scene!.progress(0.3).progress(1);
      expect(shown(parts[4])).toBe(0);
      scene!.progress(0.3).progress(0);
      parts.forEach((part, index) => expect(shown(part), part?.className).toBeCloseTo(before[index], 2));
    }
  });
});
