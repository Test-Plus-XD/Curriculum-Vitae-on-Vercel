import type { Viewport } from 'next';

// The colour in which a phone may paint its own toolbar, by the theme of the phone.
function toolbar(light: string, dark: string): Viewport {
  return {
    themeColor: [
      { media: '(prefers-color-scheme: light)', color: light },
      { media: '(prefers-color-scheme: dark)', color: dark },
    ],
  };
}

// The two grounds of the site, as `--bg` has them in globals.css: the old paper of the CV, and the clean sheet of the other pages.
export const OLD_PAPER = toolbar('#f5efe6', '#161412');
export const CLEAN_SHEET = toolbar('#f2f1ed', '#121110');
