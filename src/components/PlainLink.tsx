'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';

// Links to the page one is reading, written as plain Markdown: for small screens, slow lines, and anyone's assistant. It is an
// ordinary link and not a page change, because the file is not part of the designed site. `pages` lists every page that has such an
// edition, as the part of its address after the language; from anywhere else, such as the 404, it leads to the CV's.
export default function PlainLink({ pages }: { pages: readonly string[] }) {
  const t = useTranslations('footer');
  const locale = useLocale();
  const pathname = usePathname();
  const page = pages.includes(pathname) ? pathname : '';
  return (
    <a href={`/${locale}${page}.md`} type="text/markdown">
      {t('plain')}
    </a>
  );
}
