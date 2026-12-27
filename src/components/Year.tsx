'use client';

import type { ComponentProps } from 'react';
import { useYesterday } from '@/lib/useYesterday';
import Stamp from './collage/Stamp';

// The year, by yesterday's date (see lib/yesterday.ts).
export default function Year({ printed }: { printed: string }) {
  return useYesterday(printed).slice(0, 4);
}

// A rubber stamp with that year in its middle.
export function YearStamp({ printed, ...stamp }: { printed: string } & Omit<ComponentProps<typeof Stamp>, 'centre'>) {
  return <Stamp {...stamp} centre={useYesterday(printed).slice(0, 4)} />;
}
