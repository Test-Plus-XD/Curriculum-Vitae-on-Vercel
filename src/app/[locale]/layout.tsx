import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { Special_Elite, Unbounded } from 'next/font/google';
import localFont from 'next/font/local';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { routing } from '@/i18n/routing';
import { PROGRAMME } from '@/lib/education';
import { COUNTS } from '@/lib/glance';
import { PROJECTS } from '@/lib/projects';
import { signLocale, signText } from '@/lib/signs';
import { OLD_PAPER } from '@/lib/theme-colour';
import { SITE } from '@/lib/profile';
import ThemeProvider from '@/components/ThemeProvider';
import TransitionProvider from '@/components/transition/TransitionProvider';
import BackgroundStage from '@/components/fx/BackgroundStage';
import CollageDefs from '@/components/collage/CollageDefs';
import CursorReticle from '@/components/fx/CursorReticle';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import OpeningSequence from '@/components/opening/OpeningSequence';
import { OPENING_GATE } from '@/components/opening/gate';
import '../../fonts/han.css';
import '../globals.css';

/// The faces of the site. Next's own font helper is used for the small Latin ones. The others are cut down to the characters that the site
/// uses by src/fonts/build_site_fonts.py: as Google serves them, every page would fetch two megabytes of characters that it never
/// shows. The Chinese faces are declared in han.css, and their names are in globals.css beside the font stacks.

// Headlines: Noto Serif Display in its black, condensed cut, drawn with the family's own single-storey a. src/fonts holds the script
// that makes it.
const title = localFont({
  src: '../../fonts/merz-display.woff2',
  weight: '700 900',
  style: 'normal',
  declarations: [{ prop: 'font-stretch', value: '62.5% 80%' }],
  variable: '--ff-title',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});

// The same family's hairline italic, for the CV sheet and the quiet lines under a headline. Its a is single-storey already.
const titleLight = localFont({
  src: '../../fonts/noto-serif-display-italic.woff2',
  weight: '300 400',
  style: 'italic',
  variable: '--ff-title-light',
  display: 'swap',
  preload: false,
  adjustFontFallback: 'Times New Roman',
});

// English body text.
const en = localFont({
  src: [
    { path: '../../fonts/line-seed-400.woff2', weight: '400' },
    { path: '../../fonts/line-seed-700.woff2', weight: '700' },
  ],
  variable: '--ff-en',
  display: 'swap',
  adjustFontFallback: 'Arial',
});

// Collage accents: a constructivist display face (with Cyrillic) and a typewriter. Decorative, so not preloaded.
const display = Unbounded({
  subsets: ['latin', 'cyrillic'],
  variable: '--ff-display',
  display: 'swap',
  preload: false,
});

const type = Special_Elite({
  subsets: ['latin'],
  weight: '400',
  variable: '--ff-type',
  display: 'swap',
  preload: false,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    metadataBase: new URL(SITE.url),
    title: { default: t('cvTitle'), template: `%s · ${t('siteName')}` },
    description: t('cvDescription', { cgpa: PROGRAMME.cgpa, projects: COUNTS.projects, videos: COUNTS.videos }),
    authors: [{ name: 'NG Yu Ham Baldwin' }],
    openGraph: {
      type: 'website',
      siteName: t('siteName'),
      locale: locale === 'zh-hk' ? 'zh_HK' : 'en_GB',
      // What a chat or a social network shows beside the link: a photograph of the landing poster.
      images: [{ url: `/images/share/${locale}.jpg`, width: 1200, height: 630, type: 'image/jpeg', alt: t('shareAlt') }],
    },
    twitter: { card: 'summary_large_image' },
  };
}

export const viewport = OLD_PAPER;

// Cloudflare, which stands in front of the site, replaces every e-mail address in a page with "[email protected]" and a script that
// puts it back. People never notice, but search engines and assistants are left without a way to reach the owner. These comments
// are its documented switch for a stretch of a page; React cannot print a comment, so each travels in an element of its own.
const EMAIL_PLAIN = '<!--email_off-->';
const EMAIL_PLAIN_END = '<!--/email_off-->';

// Without JavaScript, everything that it would have brought in is shown, with the baked prints in the place of the 3D pieces, and the buttons,
// which could do nothing, are left out.
const NO_SCRIPT_CSS =
  '[data-fx-hide]{opacity:1!important;animation:none!important}.readymade-print,.objets-prints{display:block!important}.objets-string,.objets-tag{visibility:visible!important}button{display:none!important}';

// The document around every page. `js-fx` lets CSS pre-hide elements that GSAP will animate in, so nothing flashes before hydration.
// The one inline script is the gate: before the first paint it decides whether the visitor is a machine, which gets the finished page
// without motion, and whether this visit opens with the title sequence.
export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'nav' });
  // The signs in the margins: every page's name in the other language.
  const names = await getTranslations({ locale: signLocale(locale), namespace: 'nav' });
  const projects = PROJECTS.map(({ id, title: name }) => [`/projects/${id}`, signText(name, signLocale(locale))]);
  const signs = { '/education': names('education'), '/projects': names('projects'), ...Object.fromEntries(projects) };

  return (
    <html
      lang={locale === 'zh-hk' ? 'zh-HK' : 'en-GB'}
      className={`js-fx ${title.variable} ${titleLight.variable} ${en.variable} ${display.variable} ${type.variable}`}
      data-cover="off"
      suppressHydrationWarning
    >
      <head>
        <noscript>
          <style>{NO_SCRIPT_CSS}</style>
        </noscript>
        <script dangerouslySetInnerHTML={{ __html: OPENING_GATE }} />
      </head>
      {/* Browser extensions often add attributes to <body>; don't treat that as a hydration error. */}
      <body className={locale === 'zh-hk' ? 'locale-zh' : 'locale-en'} suppressHydrationWarning>
        <span hidden dangerouslySetInnerHTML={{ __html: EMAIL_PLAIN }} />
        <NextIntlClientProvider>
          <ThemeProvider>
            <TransitionProvider>
              <a href="#main" className="skip-link">
                {t('skip')}
              </a>
              <CollageDefs />
              <BackgroundStage signs={signs} />
              <Header />
              <main id="main" className="site-main">
                {children}
              </main>
              <Footer />
              <OpeningSequence />
              <CursorReticle />
            </TransitionProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
        <span hidden dangerouslySetInnerHTML={{ __html: EMAIL_PLAIN_END }} />
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}