import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REDUCED_MOTION } from '@/lib/gsap';

vi.mock('./ReadymadeCanvas', () => ({ default: () => null }));

// Loads the module afresh, because it remembers every file for the whole visit. Each address answers what `answer` says.
async function visit({ width = 1440, still = false, answer = () => true }: { width?: number; still?: boolean; answer?: (address: string) => boolean } = {}) {
  const network = vi.fn(async (address: string) => ({ ok: answer(address), status: 404, arrayBuffer: async () => new ArrayBuffer(8) }));
  vi.stubGlobal('fetch', network);
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: still && query === REDUCED_MOTION, media: query, addEventListener: () => {} }));
  vi.resetModules();
  const ahead = await import('./ahead');
  return { ...ahead, network, asked: () => network.mock.calls.map(([address]) => address) };
}

describe('sending for a 3D piece', () => {
  beforeEach(() => vi.stubGlobal('devicePixelRatio', 1));
  afterEach(() => vi.unstubAllGlobals());

  it('fetches every file once, however many pieces ask for it', async () => {
    const { fetchFile, network, ROOM } = await visit();
    const [first, second] = await Promise.all([fetchFile(ROOM), fetchFile(ROOM)]);
    expect(second).toBe(first);
    await fetchFile(ROOM);
    expect(network).toHaveBeenCalledOnce();
  });

  it('tries again after a failure, instead of remembering it', async () => {
    let up = false;
    const { fetchFile, network, ROOM } = await visit({ answer: () => up });
    await expect(fetchFile(ROOM)).rejects.toThrow('404');
    up = true;
    await expect(fetchFile(ROOM)).resolves.toBeInstanceOf(ArrayBuffer);
    expect(network).toHaveBeenCalledTimes(2);
  });

  it('sends for the room and the scans of the piece that opens the page', async () => {
    const { sendAhead, asked, ROOM } = await visit();
    sendAhead('/projects');
    expect(asked()).toEqual([ROOM, '/models/light/painted_wooden_stool.glb']);
  });

  it('leaves out what will not be seen', async () => {
    const elsewhere = await visit();
    elsewhere.sendAhead('/projects/pourrice');
    expect(elsewhere.asked()).toEqual([]);
    const still = await visit({ still: true });
    still.sendAhead('/education');
    expect(still.asked()).toEqual([]);
    // A phone's poster has no lead type, but its Education page has the head.
    const phone = await visit({ width: 390 });
    phone.sendAhead('/');
    expect(phone.asked()).toEqual([]);
    phone.sendAhead('/education');
    expect(phone.asked()).toHaveLength(5);
  });
});
