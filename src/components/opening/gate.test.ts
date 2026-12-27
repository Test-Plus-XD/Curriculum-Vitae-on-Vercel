import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALIVE_MS, OPENING_GATE, OPENING_GATE_BODY } from './gate';

interface Visit {
  type?: 'navigate' | 'reload' | 'back_forward' | 'prerender';
  referrer?: string;
  search?: string;
  reduced?: boolean;
  webdriver?: boolean;
  userAgent?: string;
}

const PERSON = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36';

// Runs the gate against a fresh <html> and stubbed browser globals, and returns the attributes it set.
function visit({ type = 'navigate', referrer = '', search = '', reduced = false, webdriver = false, userAgent = PERSON }: Visit) {
  const html = document.implementation.createHTMLDocument('gate');
  const doc = { documentElement: html.documentElement, head: html.head, referrer, createElement: (t: string) => html.createElement(t) };
  const location = { search, origin: 'https://cv.example' };
  const performance = { getEntriesByType: () => (type ? [{ type }] : []) };
  const matchMedia = () => ({ matches: reduced });
  const navigator = { webdriver, userAgent };
  new Function('document', 'location', 'performance', 'matchMedia', 'navigator', OPENING_GATE_BODY)(doc, location, performance, matchMedia, navigator);
  return {
    opening: html.documentElement.getAttribute('data-opening'),
    cover: html.documentElement.getAttribute('data-cover'),
    preloads: html.head.querySelectorAll('link[rel="preload"]').length,
  };
}

describe('a page whose scripts never come', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  // Runs the gate in a document that hides things in favour of an entrance, and says whether it still does so after the time is up.
  const hides = (come: boolean) => {
    const html = document.implementation.createHTMLDocument('gate');
    html.documentElement.className = 'js-fx light';
    const doc = { documentElement: html.documentElement, head: html.head, referrer: '', createElement: (t: string) => html.createElement(t) };
    const performance = { getEntriesByType: () => [{ type: 'navigate' }] };
    new Function('document', 'location', 'performance', 'matchMedia', 'navigator', OPENING_GATE_BODY)(doc, { search: '', origin: 'https://cv.example' }, performance, () => ({ matches: false }), { userAgent: PERSON });
    vi.advanceTimersByTime(ALIVE_MS - 100);
    expect(html.documentElement.className).toBe('js-fx light');
    if (come) html.documentElement.dataset.alive = '';
    vi.advanceTimersByTime(200);
    return html.documentElement.classList.contains('js-fx');
  };

  it('shows everything after a while, and leaves a page alone whose scripts have come', () => {
    expect(hides(false)).toBe(false);
    expect(hides(true)).toBe(true);
  });
});

describe('stillness for machines', () => {
  // Whether the gate gives this browser the finished page instead of the performance.
  const isStill = (options: Visit) => {
    const html = document.implementation.createHTMLDocument('gate');
    const doc = { documentElement: html.documentElement, head: html.head, referrer: '', createElement: (t: string) => html.createElement(t) };
    const { webdriver = false, userAgent = PERSON, search = '' } = options;
    const performance = { getEntriesByType: () => [{ type: 'navigate' }] };
    new Function('document', 'location', 'performance', 'matchMedia', 'navigator', OPENING_GATE_BODY)(doc, { search, origin: 'https://cv.example' }, performance, () => ({ matches: false }), { webdriver, userAgent });
    return html.documentElement.hasAttribute('data-still');
  };

  it('recognises automated browsers, crawlers and assistants', () => {
    expect(isStill({ webdriver: true })).toBe(true);
    for (const name of ['Googlebot/2.1', 'bingbot/2.0', 'ClaudeBot/1.0', 'Claude-User/1.0', 'Claude-SearchBot/1.0', 'ChatGPT-User/1.0', 'PerplexityBot/1.0', 'Perplexity-User/1.0', 'Google-InspectionTool/1.0', 'HeadlessChrome/149.0.0.0', 'Applebot/0.1']) {
      expect(isStill({ userAgent: `Mozilla/5.0 (compatible; ${name})` }), name).toBe(true);
    }
  });

  it('never opens with the title sequence for a machine, even when forced', () => {
    expect(visit({ webdriver: true })).toEqual({ opening: null, cover: null, preloads: 0 });
    expect(visit({ webdriver: true, search: '?intro=1' }).opening).toBeNull();
  });

  it('leaves people alone, whatever they browse with', () => {
    expect(isStill({})).toBe(false);
    expect(isStill({ userAgent: 'Mozilla/5.0 (Linux; Android 14; CUBOT KINGKONG 9) AppleWebKit/537.36 Chrome/149.0.0.0 Mobile Safari/537.36' })).toBe(false);
    // A window inside an assistant's app, with a person in front of it.
    expect(isStill({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Claude/1.5.0 Chrome/148.0.0.0 Electron/42.0.0 Safari/537.36' })).toBe(false);
    expect(isStill({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1' })).toBe(false);
  });
});

describe('opening gate', () => {
  it('plays on a fresh visit from outside the site', () => {
    expect(visit({})).toEqual({ opening: 'on', cover: 'on', preloads: 1 });
    expect(visit({ referrer: 'https://www.google.com/' }).opening).toBe('on');
  });

  it('plays on every reload, whatever the referrer', () => {
    expect(visit({ type: 'reload', referrer: 'https://cv.example/en/projects' }).opening).toBe('on');
  });

  it('skips navigations from the site itself (language switch, new tab) and back/forward', () => {
    expect(visit({ referrer: 'https://cv.example/en' })).toEqual({ opening: null, cover: null, preloads: 0 });
    expect(visit({ type: 'back_forward' }).opening).toBeNull();
    expect(visit({ type: 'prerender' }).opening).toBeNull();
  });

  it('never plays under reduced motion, even when forced', () => {
    expect(visit({ reduced: true }).opening).toBeNull();
    expect(visit({ reduced: true, search: '?intro=1' }).opening).toBeNull();
  });

  it('can be forced or skipped with ?intro', () => {
    expect(visit({ referrer: 'https://cv.example/en', search: '?intro=1' }).opening).toBe('on');
    expect(visit({ type: 'reload', search: '?a=b&intro=0' }).opening).toBeNull();
    expect(visit({ search: '?intro=10' }).opening).toBe('on');
  });

  it('is wrapped so a failure can never break the page', () => {
    expect(OPENING_GATE.startsWith('(function(){try{')).toBe(true);
    expect(OPENING_GATE.endsWith('}catch(e){}})();')).toBe(true);
    expect(OPENING_GATE).not.toContain('\n');
  });
});
