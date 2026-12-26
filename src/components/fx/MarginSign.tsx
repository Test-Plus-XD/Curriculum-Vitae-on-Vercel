'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from '@/i18n/navigation';
import { FULL_MOTION, gsap } from '@/lib/gsap';
import { hangSign, type SignPlace } from '@/lib/signs';
import { marginBesideText } from './margin';

// The page's name in the other language, hung in the left margin as an outlined sign (see lib/signs.ts). Its letters are only painted, from
// an attribute, so nobody has to read the name twice. It travels down its margin, or up if it is longer than the window, as far as
// one has read. Under reduced motion it stands still, in type that is small enough for the whole name. A window without wide margins
// goes without it, and so does the CV, whose poster fills the window. `signs` holds the words by page.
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
    let travels = false;
    let travelled = 0;
    const move = () => {
      if (place) sign.style.transform = `translate3d(0, ${(place.top + place.speed * travelled).toFixed(1)}px, 0)`;
    };
    // Measures the page and hangs the sign accordingly.
    const hang = () => {
      const { clientHeight: height, scrollHeight } = document.documentElement;
      const head = document.querySelector('.site-header')?.clientHeight ?? 0;
      place = hangSign({ height, margin: marginBesideText(), head, scroll: travels ? scrollHeight - height : 0 }, { length, chinese });
      sign.toggleAttribute('data-ready', Boolean(place));
      if (!place) return;
      sign.style.fontSize = `${place.size.toFixed(1)}px`;
      sign.style.left = `${place.left.toFixed(1)}px`;
      sign.style.setProperty('--scale', Math.min(1, place.size / 330).toFixed(2));
      move();
    };

    const resized = new ResizeObserver(hang);
    let gone = false;
    // Lets the sign travel with the page, or stand still.
    const setTravel = (on: boolean) => {
      travels = on;
      travelled = on ? window.scrollY : 0;
      if (length && !gone) hang();
    };
    // The length can be told only once the face is there, and a narrow window never needs to fetch it. It is measured at the size that the
    // sign has already: a size set just before might not have arrived yet, because reduced motion turns every change into a very short transition.
    const measure = async () => {
      const { fontFamily, fontWeight, fontSize } = getComputedStyle(sign);
      await document.fonts.load(`${fontWeight} ${fontSize} ${fontFamily}`, words).catch(() => []);
      if (gone) return;
      length = sign.offsetHeight / parseFloat(fontSize);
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
      setTravel(true);
      window.addEventListener('scroll', follow, { passive: true });
      return () => {
        window.removeEventListener('scroll', follow);
        setTravel(false);
      };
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
