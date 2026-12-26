import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPENING_END_EVENT, REVEAL_EVENT, UNCOVERED_EVENT, onPageReveal, onPageSettled } from './reveal';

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
