'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';

// Links to the page one is reading, written as plain Markdown: for small screens, slow lines, and anyone's assistant. It is an
// ordinary link and not a page change, because the file is not part of the designed site.
export default function PlainLink({ className }: { className?: string }) {
  const t = useTranslations('footer');
  const locale = useLocale();
  const pathname = usePathname();
  // The CV is the language's own address; a page that does not exist has no plain edition, so it falls back to the CV's.
  const page = /^\/(education|projects(\/[\w-]+)?)$/.test(pathname) ? pathname : '';
  return (
    <a href={`/${locale}${page}.md`} type="text/markdown" className={className}>
      {t('plain')}
    </a>
  );
}
