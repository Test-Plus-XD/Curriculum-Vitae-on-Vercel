'use client';

import { useSyncExternalStore } from 'react';
import { getYesterday } from './yesterday';

// The date does not change while somebody reads.
const still = () => () => {};

// Yesterday by the visitor's own clock. A page is built ahead, and the one that somebody gets may be some days old, so the date that was printed
// into it stands only until the browser has taken over.
export function useYesterday(printed: string): string {
  return useSyncExternalStore(still, () => getYesterday(), () => printed);
}
