import { prefersReducedMotion } from '@/lib/gsap';
import { FOUND_OBJECTS } from '../objets/objects';
import { isSharp, readScreen } from './detail';

/// A 3D piece is to move as soon as possible, so nothing may wait for something else that it does not need. Its code and its files are sent for
/// together, as soon as the page's script runs, and for the next page already when a visitor reaches for the link to it. This file knows nothing
/// of three.js, so that every page can use it.

// Everything three-dimensional that has files of its own to wait for or a canvas to run on.
export type PieceName = 'hausmann' | 'duchamp' | 'manray' | 'sort' | 'mobile';

// The scans that a piece is made of (public/models). The iron and the lead type are built from nothing but numbers.
const SCANS: Partial<Record<PieceName, readonly string[]>> = {
  hausmann: ['marble_bust_01', 'vintage_pocket_watch', 'measuring_tape_01', 'round_spectacles'],
  duchamp: ['painted_wooden_stool'],
  mobile: FOUND_OBJECTS.map(({ model }) => model),
};

// The piece that opens each page.
const OPENERS: Partial<Record<string, PieceName>> = { '/': 'sort', '/education': 'hausmann', '/projects': 'duchamp' };
// The poster of the landing page has no room for its lead type in a window narrower than this, in CSS pixels (see `.frag-type`).
const POSTER_ROOM = 768;

// The room that every piece reflects (see room.ts).
export const ROOM = '/models/room.bin';

// The canvas of the readymades and the lead type, and that of the mobile. Each has to stay the same function, because React compares them.
export const loadReadymade = () => import('./ReadymadeCanvas');
export const loadMobile = () => import('../objets/ObjetsCanvas');

// Where a scan lies: the full one for a sharp screen, its lighter copy for any other.
export const scanAddress = (name: string) => `/models/${isSharp(readScreen()) ? '' : 'light/'}${name}.glb`;

const files = new Map<string, Promise<ArrayBuffer>>();

// Fetches a file once and keeps it for the whole visit, so that a piece that comes back needs no network. A failed attempt is forgotten, and the
// next one tries again.
export function fetchFile(address: string): Promise<ArrayBuffer> {
  const known = files.get(address);
  if (known) return known;
  const file = fetch(address).then((response) => {
    if (!response.ok) throw new Error(`${address}: ${response.status}`);
    return response.arrayBuffer();
  });
  files.set(address, file);
  file.catch(() => files.delete(address));
  return file;
}

// Sends for the files of a piece. Whoever needs them asks `fetchFile` again, and hears there if one of them could not be had.
export function sendFor(piece: PieceName) {
  for (const address of [ROOM, ...(SCANS[piece] ?? []).map(scanAddress)]) fetchFile(address).catch(() => {});
}

// Sends for what a page opens with, before the page itself is there. The wall of a page change takes longer to close than the files take to come,
// so the piece can be built behind it. Under reduced motion the baked print is all that will be seen.
export function sendAhead(page: string) {
  const piece = OPENERS[page];
  if (!piece || prefersReducedMotion() || (piece === 'sort' && window.innerWidth < POSTER_ROOM)) return;
  loadReadymade().catch(() => {});
  sendFor(piece);
}
