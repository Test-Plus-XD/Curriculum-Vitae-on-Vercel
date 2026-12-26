import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import RansomText from '@/components/collage/RansomText';
import ReadymadeFigure from '@/components/readymade/ReadymadeFigure';
import TransitionLink from '@/components/transition/TransitionLink';
import { pageUrl } from '@/lib/seo';
import { CLEAN_SHEET } from '@/lib/theme-colour';

export const viewport = CLEAN_SHEET;

// Next sends the body of this page to scripts only: a reader without them gets the status 404, this title and this description. So the
// description holds the message and the way home.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'notFound' });
  return { title: t('title'), description: `${t('body')} ${t('home')}: ${pageUrl(locale, '')}` };
}

// The page for addresses that lead nowhere. It is a sum with a hole in it: the nought of the 404 has been torn out of the paper, and
// all that is left there is Man Ray's iron, which ruins whatever it touches. The figures are painted; the message is real text.
export default async function NotFound() {
  const t = await getTranslations('notFound');
  const tn = await getTranslations('transition');
  return (
    <div className="page page-404" data-shape="hole">
      <div className="sum-404">
        <span className="figure-404 font-title" aria-hidden="true" data-glyphs="4" />
        <ReadymadeFigure work="manray" number={3} />
        <span className="figure-404 font-title" aria-hidden="true" data-glyphs="4" />
      </div>
      <div className="message-404">
        <RansomText as="h1" text={t('title')} className="ransom-404" />
        <div className="note-404">
          <p>{t('body')}</p>
          <TransitionLink href="/" label={tn('cv')} className="action-button action-primary">
            {t('home')}
          </TransitionLink>
        </div>
      </div>
    </div>
  );
}
