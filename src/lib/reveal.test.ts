import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPENING_END_EVENT, REVEAL_EVENT, UNCOVERED_EVENT, onPageReveal, onPageSettled, watchView, whenCalm } from './reveal';

const page = document.documentElement;
const say = (event: string) => window.dispatchEvent(new Event(event));

describe('waiting for the page', () => {
  beforeEach(() => {
    page.dataset.cover = 'off';
  });
  afterEach(() => {
    delete page.dataset.cover;
    delete page.dataset.opening;
  });

  it('starts at once when nothing is in the way', () => {
    const entrance = vi.fn();
    const heavy = vi.fn();
    onPageReveal(entrance);
    onPageSettled(heavy);
    expect(entrance).toHaveBeenCalledOnce();
    expect(heavy).toHaveBeenCalledOnce();
  });

  it('plays the entrances while the wall is ripped away, and leaves heavy work until it has gone', () => {
    const entrance = vi.fn();
    const heavy = vi.fn();
    page.dataset.cover = 'on';
    onPageReveal(entrance);
    onPageSettled(heavy);
    expect(entrance).not.toHaveBeenCalled();

    page.dataset.cover = 'leaving';
    say(REVEAL_EVENT);
    expect(entrance).toHaveBeenCalledOnce();
    expect(heavy).not.toHaveBeenCalled();

    page.dataset.cover = 'off';
    say(UNCOVERED_EVENT);
    expect(heavy).toHaveBeenCalledOnce();
  });

  it('leaves heavy work until the opening has been taken down', () => {
    const heavy = vi.fn();
    page.dataset.cover = 'on';
    page.dataset.opening = 'on';
    onPageSettled(heavy);
    page.dataset.cover = 'off';
    say(REVEAL_EVENT);
    expect(heavy).not.toHaveBeenCalled();
    say(OPENING_END_EVENT);
    expect(heavy).toHaveBeenCalledOnce();
  });

  it('forgets work that is called off, however far it has come', () => {
    const heavy = vi.fn();
    page.dataset.cover = 'on';
    const callOff = onPageSettled(heavy);
    page.dataset.cover = 'leaving';
    say(REVEAL_EVENT);
    callOff();
    say(UNCOVERED_EVENT);
    expect(heavy).not.toHaveBeenCalled();
  });
});

describe('watching the window', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('believes the latest of several reports, and stops when it is told to', () => {
    let report: (entries: { isIntersecting: boolean }[]) => void = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal('IntersectionObserver', function (this: object, callback: typeof report) {
      report = callback;
      return { observe: vi.fn(), disconnect };
    });
    const seen = vi.fn();
    const off = watchView(document.body, seen, '400px 0px');
    report([{ isIntersecting: false }, { isIntersecting: true }]);
    expect(seen).toHaveBeenLastCalledWith(true);
    report([{ isIntersecting: false }]);
    expect(seen).toHaveBeenLastCalledWith(false);
    off();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});

describe('waiting for a calm page', () => {
  let frames: FrameRequestCallback[] = [];
  let now = 0;
  // Lets one frame pass, this many milliseconds after the last.
  const pass = (after: number) => {
    now += after;
    const waiting = frames;
    frames = [];
    waiting.forEach((frame) => frame(now));
  };

  beforeEach(() => {
    frames = [];
    now = 0;
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => {
      frames = [];
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('begins only after a run of frames that came in time', () => {
    const begin = vi.fn();
    whenCalm(begin);
    for (let frame = 0; frame < 10; frame += 1) pass(16);
    pass(300);
    for (let frame = 0; frame < 10; frame += 1) pass(16);
    expect(begin).not.toHaveBeenCalled();
    for (let frame = 0; frame < 10; frame += 1) pass(16);
    expect(begin).toHaveBeenCalledOnce();
  });

  it('leaves a page alone that is being scrolled', () => {
    let place = 0;
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => place);
    const begin = vi.fn();
    whenCalm(begin);
    for (let frame = 0; frame < 60; frame += 1) {
      place += 8;
      pass(16);
    }
    expect(begin).not.toHaveBeenCalled();
    for (let frame = 0; frame < 20; frame += 1) pass(16);
    expect(begin).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });

  it('does not wait for ever on a slow machine, and not at all once it is told to stop', () => {
    const begin = vi.fn();
    whenCalm(begin);
    for (let frame = 0; frame < 100; frame += 1) pass(100);
    expect(begin).toHaveBeenCalledOnce();
    const never = vi.fn();
    whenCalm(never)();
    for (let frame = 0; frame < 100; frame += 1) pass(16);
    expect(never).not.toHaveBeenCalled();
  });
});
