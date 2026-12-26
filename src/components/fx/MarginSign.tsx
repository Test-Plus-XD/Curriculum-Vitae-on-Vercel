'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from '@/i18n/navigation';
import { FULL_MOTION, gsap } from '@/lib/gsap';
import { hangSign, type SignPlace } from '@/lib/signs';
import { marginBesideText } from './margin';

// The size at which the length of a sign's words is measured, in pixels.
const TRIAL = 100;

// The page's name in the other language, hung in the left margin as an outlined sign (see lib/signs.ts). Its letters are only painted, from
// an attribute, so nobody has to read the name twice. It travels down its margin, or up if it is longer than the window, as far as
// one has read, and stands still under reduced motion. A window without wide margins goes without it, and so does the CV, whose
// poster fills the window. `signs` holds the words by page.
export default function MarginSign({ signs }: { signs: Record<string, string> }) {
  const signRef = useRef<HTMLDivElement>(null);
  const words = signs[usePathname()];

  useEffect(() => {
    const sign = signRef.current;
    const main = document.getElementById('main');
    if (!sign || !main) return;
    const chinese = /\p{Script=Han}/u.test(words);
    let length = 0;
    let place: SignPlace | null = null;
    let travelled = 0;
    const move = () => {
      if (place) sign.style.transform = `translate3d(0, ${(place.top + place.speed * travelled).toFixed(1)}px, 0)`;
    };
    // Measures the page and hangs the sign accordingly.
    const hang = () => {
      const { clientHeight: height, scrollHeight } = document.documentElement;
      const head = document.querySelector('.site-header')?.clientHeight ?? 0;
      place = hangSign({ height, margin: marginBesideText(), head, scroll: scrollHeight - height }, { length, chinese });
      sign.toggleAttribute('data-ready', Boolean(place));
      if (!place) return;
      sign.style.fontSize = `${place.size.toFixed(1)}px`;
      sign.style.left = `${place.left.toFixed(1)}px`;
      sign.style.setProperty('--scale', Math.min(1, place.size / 330).toFixed(2));
      move();
    };

    const resized = new ResizeObserver(hang);
    let gone = false;
    // The length can be told only once the face is there, and a narrow window never needs to fetch it.
    const measure = async () => {
      const { fontFamily, fontWeight } = getComputedStyle(sign);
      await document.fonts.load(`${fontWeight} ${TRIAL}px ${fontFamily}`, words).catch(() => []);
      if (gone) return;
      sign.style.fontSize = `${TRIAL}px`;
      length = sign.offsetHeight / TRIAL;
      resized.observe(main);
      resized.observe(document.documentElement);
    };
    const wide = window.matchMedia('(min-width: 1280px)');
    const begin = () => void (wide.matches && !length && measure());
    begin();
    wide.addEventListener('change', begin);

    const media = gsap.matchMedia();
    media.add(FULL_MOTION, () => {
      const follow = () => {
        travelled = window.scrollY;
        move();
      };
      follow();
      window.addEventListener('scroll', follow, { passive: true });
      return () => window.removeEventListener('scroll', follow);
    });
    return () => {
      gone = true;
      media.revert();
      resized.disconnect();
      wide.removeEventListener('change', begin);
    };
  }, [words]);

  return words ? <div key={words} ref={signRef} className="margin-sign" data-glyphs={words} /> : null;
}
