import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPENING_END_EVENT, REVEAL_EVENT, UNCOVERED_EVENT, afterWatching, onPageReveal, onPageSettled, watchView, whenCalm, whenFree } from './reveal';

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

describe('a clock for what somebody is looking at', () => {
  let hidden = false;
  // Sends the tab to the background or brings it back.
  const turn = (away: boolean) => {
    hidden = away;
    document.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(() => {
    hidden = false;
    vi.useFakeTimers();
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('stands still while the tab lies in the background', () => {
    const late = vi.fn();
    afterWatching(late, 8000);
    vi.advanceTimersByTime(5000);
    turn(true);
    vi.advanceTimersByTime(60000);
    turn(false);
    vi.advanceTimersByTime(2900);
    expect(late).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(late).toHaveBeenCalledOnce();
    turn(true);
    turn(false);
    vi.advanceTimersByTime(60000);
    expect(late).toHaveBeenCalledOnce();
  });

  it('begins with the first look at a tab that was opened behind another, and stops when it is told to', () => {
    const late = vi.fn();
    hidden = true;
    const stop = afterWatching(late, 8000);
    vi.advanceTimersByTime(60000);
    turn(false);
    vi.advanceTimersByTime(7900);
    expect(late).not.toHaveBeenCalled();
    stop();
    turn(true);
    turn(false);
    vi.advanceTimersByTime(60000);
    expect(late).not.toHaveBeenCalled();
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
    for (let frame = 0; frame < 3; frame += 1) pass(16);
    pass(300);
    for (let frame = 0; frame < 2; frame += 1) pass(16);
    expect(begin).not.toHaveBeenCalled();
    pass(16);
    expect(begin).toHaveBeenCalledOnce();
  });

  it('leaves a page alone that is being scrolled, as long as its patience lasts', () => {
    let place = 0;
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => place);
    const begin = vi.fn();
    const hurried = vi.fn();
    whenCalm(begin, 3000);
    whenCalm(hurried);
    for (let frame = 0; frame < 60; frame += 1) {
      place += 8;
      pass(16);
    }
    expect(hurried).toHaveBeenCalledOnce();
    expect(begin).not.toHaveBeenCalled();
    for (let frame = 0; frame < 4; frame += 1) pass(16);
    expect(begin).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });

  it('builds a scene at once behind the wall of a page change, and otherwise on the calm page', () => {
    const hidden = vi.fn();
    page.dataset.cover = 'on';
    whenFree(hidden);
    expect(hidden).toHaveBeenCalledOnce();

    const early = vi.fn();
    page.dataset.opening = 'on';
    whenFree(early);
    page.dataset.cover = 'off';
    say(REVEAL_EVENT);
    for (let frame = 0; frame < 5; frame += 1) pass(16);
    expect(early).not.toHaveBeenCalled();
    delete page.dataset.opening;
    say(OPENING_END_EVENT);
    expect(early).not.toHaveBeenCalled();
    for (let frame = 0; frame < 5; frame += 1) pass(16);
    expect(early).toHaveBeenCalledOnce();

    const never = vi.fn();
    whenFree(never)();
    for (let frame = 0; frame < 5; frame += 1) pass(16);
    expect(never).not.toHaveBeenCalled();
    delete page.dataset.cover;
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
