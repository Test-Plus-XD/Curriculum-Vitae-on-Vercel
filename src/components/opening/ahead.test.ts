import { afterEach, describe, expect, it, vi } from 'vitest';

const built: { width: number; height: number; canvas: { remove: () => void }; dispose: ReturnType<typeof vi.fn> }[] = [];
vi.mock('./set', () => ({
  buildSet: async (_lines: number, width: number, height: number) => {
    const set = { width, height, canvas: { remove: () => {} }, dispose: vi.fn() };
    built.push(set);
    return set;
  },
}));

// Loads the module afresh for a window of this size, because it remembers what it has sent for.
async function visit(width: number, height: number) {
  built.length = 0;
  vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  vi.resetModules();
  return import('./ahead');
}

describe('sending for the set of the opening', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('builds it once, however often it is sent for, and hands it over', async () => {
    const { sendForSet, takeSet } = await visit(1440, 900);
    sendForSet();
    const sent = await sendForSet();
    expect(await takeSet(1440, 900)).toBe(sent);
    expect(built).toHaveLength(1);
  });

  it('gives whoever asks after that a new one', async () => {
    const { takeSet } = await visit(1440, 900);
    const first = await takeSet(1440, 900);
    expect(await takeSet(1440, 900)).not.toBe(first);
  });

  it('calls the opening off for whoever has waited too long, and gives the page back', async () => {
    const { callOff, sendForSet } = await visit(1440, 900);
    const html = document.documentElement;
    const told: string[] = [];
    for (const name of ['fx:reveal', 'fx:opening-end']) window.addEventListener(name, () => told.push(name), { once: true });
    const clock = vi.spyOn(performance, 'now').mockReturnValue(3000);
    Object.assign(html.dataset, { opening: 'on', cover: 'on' });
    await sendForSet();
    expect(callOff()).toBe(false);
    clock.mockReturnValue(9000);
    window.history.replaceState(null, '', '?intro=1');
    expect(callOff()).toBe(false);
    window.history.replaceState(null, '', '/');
    expect(callOff()).toBe(true);
    clock.mockRestore();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(html.dataset.opening).toBeUndefined();
    expect(html.dataset.cover).toBe('off');
    expect(told).toEqual(['fx:reveal', 'fx:opening-end']);
    expect(built[0].dispose).toHaveBeenCalledOnce();
    // There is no opening left to call off.
    expect(callOff()).toBe(false);
  });

  it('builds it again if a telephone was turned while the page was loading', async () => {
    const { sendForSet, takeSet } = await visit(844, 390);
    await sendForSet();
    const set = await takeSet(390, 844);
    expect([set.width, set.height]).toEqual([390, 844]);
    expect(built).toHaveLength(2);
    expect(built[0].dispose).toHaveBeenCalledOnce();
    expect(built[1].dispose).not.toHaveBeenCalled();
  });
});
