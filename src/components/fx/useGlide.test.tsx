import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useGlide from './useGlide';

// A page with one passage, a button, and nothing else.
function Page() {
  useGlide(() => [{ from: 0, to: 1000, leave: 20, back: 200 }]);
  return <button type="button">Press</button>;
}

let place = 0;
let reduced = false;

// Moves the page, as the browser does for a wheel, a key or the scroll bar.
function scroll(to: number) {
  place = to;
  window.dispatchEvent(new Event('scroll'));
}

// Lets the pause and the shortest glide go by.
const wait = (milliseconds: number) => act(() => new Promise<void>((done) => setTimeout(done, milliseconds)));

beforeEach(() => {
  place = 0;
  reduced = false;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => place);
  vi.spyOn(window, 'scrollTo').mockImplementation(((options: ScrollToOptions) => scroll(options.top ?? 0)) as typeof window.scrollTo);
  window.matchMedia = ((query: string) => ({ matches: reduced && query.includes('reduce'), media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
});

afterEach(() => vi.restoreAllMocks());

describe('useGlide', () => {
  it('takes a visitor who stops in a passage to its end', async () => {
    render(<Page />);
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    scroll(100);
    await wait(1900);
    expect(place).toBe(1000);
  });

  it('leaves a dragged scroll bar, a selection and reduced motion alone', async () => {
    render(<Page />);
    scroll(100);
    await wait(320);
    expect(place).toBe(100);
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, buttons: 1 }));
    scroll(200);
    await wait(320);
    expect(place).toBe(200);
    reduced = true;
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    scroll(300);
    await wait(320);
    expect(place).toBe(300);
  });

  it('does not take the space bar on a button for scrolling', async () => {
    render(<Page />);
    screen.getByRole('button').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    scroll(100);
    await wait(320);
    expect(place).toBe(100);
  });

  it('follows a scrolling key, but not one that moved nothing', async () => {
    render(<Page />);
    scroll(100);
    await wait(320);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await wait(320);
    scroll(150);
    await wait(320);
    expect(place).toBe(150);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown' }));
    scroll(400);
    await wait(1900);
    expect(place).toBe(1000);
  });

  it('gives up a glide when the window changes its width', async () => {
    render(<Page />);
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    scroll(100);
    await wait(500);
    window.innerWidth += 100;
    window.dispatchEvent(new Event('resize'));
    const left = place;
    expect(left).toBeLessThan(1000);
    await wait(320);
    expect(place).toBe(left);
  });

  it('hands the page over at once, and lets go of it when it is left', async () => {
    const { unmount } = render(<Page />);
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    scroll(100);
    await wait(500);
    expect(place).toBeGreaterThan(100);
    window.dispatchEvent(new Event('pointerdown'));
    const held = place;
    expect(held).toBeLessThan(1000);
    await wait(320);
    expect(place).toBe(held);
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    scroll(held + 10);
    unmount();
    await wait(320);
    expect(place).toBe(held + 10);
  });
});
