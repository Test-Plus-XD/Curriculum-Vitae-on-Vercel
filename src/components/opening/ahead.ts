import { OPENING_END_EVENT, REVEAL_EVENT } from '@/lib/reveal';
import { ROOM, fetchFile, scanAddress } from '../readymade/ahead';
import { readScreen } from '../readymade/detail';
import type { OpeningSet } from './set';
import { scansFor } from './things';

/// The solid things of the opening are due within a second of its start, so everything that they need is sent for at once, before React has taken
/// the page over: their code, the room that they reflect and the scans. This file knows nothing of three.js, because every page carries it.

// Whoever has waited this long for the page's scripts, in milliseconds since asking for the page, gets the page at once. It has to be sooner than the
// style sheet gives the page back by itself (`op-failsafe`), or the opening would take it away again.
const TOO_LATE_MS = 7000;

let coming: Promise<OpeningSet> | null = null;

// On how many lines the name may be set at most: the English one has a last word that can stand alone.
export const nameLines = () => (document.documentElement.lang.startsWith('zh') ? 1 : 2);

// Has the set built for a window of this size.
const build = (width: number, height: number) => import('./set').then(({ buildSet }) => buildSet(nameLines(), width, height));

// Sends for the set and has it built for the window as it is, once.
export function sendForSet(): Promise<OpeningSet> {
  if (coming) return coming;
  for (const address of [ROOM, ...scansFor(readScreen().frugal).map(scanAddress)]) fetchFile(address).catch(() => {});
  coming = build(window.innerWidth, window.innerHeight);
  coming.catch(() => {});
  return coming;
}

// Calls the opening off if it would come too late, and says whether it did. An address that asks for the opening gets it all the same.
export function callOff(): boolean {
  const html = document.documentElement;
  if (html.dataset.opening !== 'on' || performance.now() < TOO_LATE_MS || /[?&]intro=1(?:&|$)/.test(window.location.search)) return false;
  delete html.dataset.opening;
  coming?.then((set) => set.dispose()).catch(() => {});
  coming = null;
  // The page's entrances play from a task of their own, so that they do not belong to whoever called.
  window.setTimeout(() => {
    html.dataset.cover = 'off';
    window.dispatchEvent(new Event(REVEAL_EVENT));
    window.dispatchEvent(new Event(OPENING_END_EVENT));
  }, 0);
  return true;
}

// Hands the set over to the opening, which has to dispose of it. Whoever asks after that gets a new one. The paper was laid out later than the set, so
// if somebody has turned a telephone in between, the set is built again to its size.
export async function takeSet(width: number, height: number): Promise<OpeningSet> {
  const sent = sendForSet();
  coming = null;
  const set = await sent;
  if (set.width === width && set.height === height) return set;
  set.canvas.remove();
  set.dispose();
  return build(width, height);
}
