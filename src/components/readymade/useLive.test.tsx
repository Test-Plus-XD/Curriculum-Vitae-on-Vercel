import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REDUCED_MOTION } from '@/lib/gsap';
import { sendFor } from './ahead';
import { ARRIVE_EVENT } from './show';
import { useLive } from './useLive';

vi.mock('./ahead', () => ({ sendFor: vi.fn() }));

interface CanvasProps {
  printed: () => boolean;
  onReady: (act: (() => void) | null) => void;
  onFail: () => void;
}

// What the last canvas was given, so that a test can speak for the piece in it.
let piece: CanvasProps;
const FakeCanvas = (props: CanvasProps) => {
  piece = props;
  return <canvas data-testid="canvas" />;
};
const load = vi.fn(async () => ({ default: FakeCanvas }));

// A figure as the readymades and the lead type use the hook, on a page that notes every arrival.
function Figure({ evenStill = false }) {
  const { boxRef, state, Canvas, printed, touch, onReady, onFail } = useLive('hausmann', load, { evenStill });
  return (
    <div ref={boxRef} data-testid="figure" data-state={state} onClick={touch}>
      {Canvas && <Canvas printed={printed} onReady={onReady} onFail={onFail} />}
    </div>
  );
}
const arrived = vi.fn();
const state = () => screen.getByTestId('figure').dataset.state;
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time));

// How far down the page the figure stands, whether motion is unwanted and who wants to hear of a change, and the watchers that have been set on
// the figure. jsdom lays nothing out.
let top = 0;
let still = false;
let hearers: (() => void)[] = [];
let watchers: ((reports: { isIntersecting: boolean }[]) => void)[] = [];

beforeEach(() => {
  top = 200;
  still = false;
  hearers = [];
  watchers = [];
  document.documentElement.classList.add('js-fx');
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: still && query === REDUCED_MOTION,
    media: query,
    addEventListener: (_kind: string, hearer: () => void) => hearers.push(hearer),
    removeEventListener: (_kind: string, hearer: () => void) => (hearers = hearers.filter((other) => other !== hearer)),
  }));
  vi.stubGlobal('IntersectionObserver', function (report: (typeof watchers)[number]) {
    watchers.push(report);
    return { observe: () => {}, disconnect: () => {} };
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top, bottom: top + 400, width: 400 }) as DOMRect);
  document.addEventListener(ARRIVE_EVENT, arrived);
});
afterEach(() => {
  document.removeEventListener(ARRIVE_EVENT, arrived);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('a living figure', () => {
  it('is sent for at once, mounted when the page is calm, and announced when it is ready', async () => {
    render(<Figure />);
    expect(state()).toBe('loading');
    expect(sendFor).toHaveBeenCalledWith('hausmann');
    expect(screen.queryByTestId('canvas')).toBeNull();
    await wait(200);
    expect(screen.getByTestId('canvas')).toBeDefined();
    expect(piece.printed()).toBe(false);
    expect(arrived).not.toHaveBeenCalled();

    const press = vi.fn();
    act(() => piece.onReady(press));
    expect(state()).toBe('ready');
    expect(arrived).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByTestId('figure'));
    expect(press).toHaveBeenCalledOnce();
    // Once it has come, no clock may take it for late.
    await wait(20000);
    expect(state()).toBe('ready');
  });

  it('leaves its place to the print when it is late, and still takes over afterwards', async () => {
    render(<Figure />);
    await wait(7900);
    expect(state()).toBe('loading');
    await wait(200);
    expect(state()).toBe('late');
    expect(piece.printed()).toBe(true);
    expect(arrived).toHaveBeenCalledOnce();
    act(() => piece.onReady(() => {}));
    expect(state()).toBe('ready');
  });

  it('is not late in a tab that nobody has looked at yet', async () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    render(<Figure />);
    await wait(60000);
    expect(state()).toBe('loading');
    hidden.mockReturnValue(false);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await wait(1000);
    expect(piece.printed()).toBe(false);
    act(() => piece.onReady(() => {}));
    expect(state()).toBe('ready');
  });

  it('takes over quietly where the print has been shown before the script came', () => {
    document.documentElement.classList.remove('js-fx');
    render(<Figure />);
    expect(state()).toBe('late');
    expect(sendFor).toHaveBeenCalledWith('hausmann');
    expect(arrived).toHaveBeenCalledOnce();
  });

  it('gives way to the print for good when its code or its drawing fails', async () => {
    load.mockRejectedValueOnce(new Error('offline'));
    const { unmount } = render(<Figure />);
    await wait(200);
    expect(state()).toBe('failed');
    expect(screen.queryByTestId('canvas')).toBeNull();
    unmount();

    render(<Figure />);
    await wait(200);
    act(() => piece.onFail());
    expect(state()).toBe('failed');
    expect(screen.queryByTestId('canvas')).toBeNull();
  });

  it('waits until somebody comes near', async () => {
    top = 9000;
    render(<Figure />);
    await wait(20000);
    expect(state()).toBe('waiting');
    expect(load).not.toHaveBeenCalled();
    act(() => watchers[0]([{ isIntersecting: true }]));
    expect(state()).toBe('loading');
    expect(load).toHaveBeenCalledOnce();
  });

  it('stays a print under reduced motion, unless a touch asks for a piece that leaves something behind', async () => {
    still = true;
    const { unmount } = render(<Figure />);
    fireEvent.click(screen.getByTestId('figure'));
    await wait(200);
    expect(state()).toBe('waiting');
    unmount();

    render(<Figure evenStill />);
    await wait(200);
    expect(state()).toBe('waiting');
    fireEvent.click(screen.getByTestId('figure'));
    await wait(200);
    expect(screen.getByTestId('canvas')).toBeDefined();
    expect(piece.printed()).toBe(true);
  });

  it('comes after all when motion is allowed while the page is open', async () => {
    still = true;
    render(<Figure />);
    await wait(200);
    expect(state()).toBe('waiting');
    still = false;
    act(() => hearers.forEach((hear) => hear()));
    expect(state()).toBe('loading');
    await wait(200);
    expect(piece.printed()).toBe(false);
  });

  it('mounts nothing any more once the page has gone', async () => {
    const { unmount } = render(<Figure />);
    unmount();
    expect(hearers).toHaveLength(0);
    await wait(20000);
    expect(screen.queryByTestId('canvas')).toBeNull();
    expect(arrived).not.toHaveBeenCalled();
  });
});
