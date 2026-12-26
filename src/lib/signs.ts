import type { Locale } from '@/i18n/routing';
import { pick, type Bilingual } from './i18n-text';

/// The sign in the margin. Beside the text of every page but the CV hangs the page's name in the site's other language, in outline and as
/// large as the margin allows, the way shop signs hang over the streets of Hong Kong: Chinese on the English pages, English on the
/// Chinese ones. Here its words are chosen and its size and place worked out; `components/fx/MarginSign.tsx` paints and moves it.

// The language of the signs on the pages of an edition.
export function signLocale(locale: Locale): Locale {
  return locale === 'en' ? 'zh-hk' : 'en';
}

// A title cut down to what goes on a sign: nothing in brackets and nothing after "for". Of a Chinese title it takes the last Chinese words,
// because the Latin ones stand in the headline already.
export function signText(title: Bilingual, locale: Locale): string {
  const [name] = pick(title, locale).split(/\s*[(（]|\sfor\s/);
  return name.match(/\p{Script=Han}+/gu)?.at(-1) ?? name;
}

// What a sign is hung in, in pixels: the height of the window, the blank strip beside the text, the head of the window that the header
// covers, and how far the page can be scrolled, which is nothing for a sign that has to stand still.
export interface Hanging {
  height: number;
  margin: number;
  head: number;
  scroll: number;
}

// A sign to hang: how long its words are, in ems, and whether they are Chinese.
export interface Sign {
  length: number;
  chinese: boolean;
}

export interface SignPlace {
  // The size of its type, and the left edge of the line that it stands on, which may lie outside the window.
  size: number;
  left: number;
  // Where its top stands while the page is at rest, and how far it moves for every pixel that the page is scrolled: a sign that is longer
  // than the window rises until its last letter has come in, and a shorter one sinks to the foot of the window.
  top: number;
  speed: number;
}

// The narrowest margin that shows enough of a sign to be worth it.
const ROOM_ENOUGH = 100;
// How far a sign keeps from the text, in pixels and at most as a share of the margin. The reading thread hangs in between.
const GAP = 52;
const GAP_SHARE = 0.36;
// The space kept free above and below a sign.
const SPACE = 28;
// The fastest that a sign may move, as a share of the page's own speed. A longer title gets smaller type instead, down to a limit. A sign that
// stands still knows no such limit, because all of its words have to be there at once.
const TOP_SPEED = 0.4;
const SMALLEST = 0.4;
// How far the letters reach to either side of the middle of their line, in ems, and which share of that the window's edge may cut off. Latin
// letters lie on their side with their heads towards the text, so mostly their tails are cut; a Chinese character fills its square and
// could lose the part that tells it from another.
const LATIN = { heads: 0.385, feet: 0.388, cut: 0.2 } as const;
const CHINESE = { heads: 0.5, feet: 0.47, cut: 0.07 } as const;

// Works out how a sign hangs, or nothing where the margin is too narrow for one.
export function hangSign({ height, margin, head, scroll }: Hanging, { length, chinese }: Sign): SignPlace | null {
  if (margin < ROOM_ENOUGH) return null;
  const { heads, feet, cut } = chinese ? CHINESE : LATIN;
  const strip = margin - Math.min(GAP, margin * GAP_SHARE);
  const room = height - head - SPACE * 2;
  const largest = Math.min(strip / ((heads + feet) * (1 - cut)), height * 0.46);
  const size = Math.min(largest, Math.max(scroll > 0 ? largest * SMALLEST : 0, (room + scroll * TOP_SPEED) / length));
  const speed = scroll > 0 ? (room - size * length) / scroll : 0;
  return { size, left: strip - (heads + 0.5) * size, top: head + SPACE, speed: Math.min(TOP_SPEED, Math.max(-TOP_SPEED, speed)) };
}
