'use client';

import { Printer } from '@/components/icons';
import { useTranslations } from 'next-intl';
import Magnetic from './fx/Magnetic';

export default function PrintButton() {
  const t = useTranslations('controls');
  return (
    <Magnetic className="no-print">
      <button type="button" className="action-button" onClick={() => window.print()}>
        <Printer size={18} />
        {t('print')}
      </button>
    </Magnetic>
  );
}
