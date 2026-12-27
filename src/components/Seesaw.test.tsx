import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL_MOTION } from '@/lib/gsap';
import Seesaw from './Seesaw';
import { ARRIVE_EVENT, THROW_EVENT } from './readymade/show';

vi.mock('./fx/DadaTypography', () => ({ default: ({ text }: { text: string }) => <h1>{text}</h1> }));

// Whether the visitor allows motion, and GSAP's own ear for a change of that.
let moving = true;
const hearers = new Set<() => void>();

beforeEach(() => {
  moving = true;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === FULL_MOTION && moving, media: query, addListener: (hear: () => void) => hearers.add(hear), removeListener: () => {} }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// Changes the visitor's preference, as the system would report it.
function allow(motion: boolean) {
  moving = motion;
  vi.advanceTimersByTime(100);
  hearers.forEach((hear) => hear());
}

describe('the seesaw', () => {
  it('keeps the piece out of sight until it is alive, and in its place ever after', () => {
    const thrown = vi.fn();
    const { container } = render(
      <Seesaw title="Projects">
        <figure>
          <div className="readymade-piece" />
        </figure>
      </Seesaw>,
    );
    const piece = container.querySelector<HTMLElement>('.readymade-piece')!;
    const flight = () => piece.style.getPropertyValue('--flight');
    piece.addEventListener(THROW_EVENT, (event) => thrown((event as CustomEvent).detail));
    expect(flight()).toBe('-200vh');

    // jsdom has no layout, so nobody is watching here: the piece is put down, and told that it need not perform.
    act(() => void piece.dispatchEvent(new Event(ARRIVE_EVENT, { bubbles: true })));
    expect(flight()).toBe('0px');
    vi.advanceTimersByTime(10);
    expect(thrown).toHaveBeenCalledExactlyOnceWith(false);

    allow(false);
    allow(true);
    expect(['', '0px']).toContain(flight());
  });
});
