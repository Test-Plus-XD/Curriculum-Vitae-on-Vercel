import { llmsFull } from '@/lib/plain/llms';
import { languageTag } from '@/lib/seo';

// The file is written ahead of time, and again once a day because the age on the CV is computed.
export const dynamic = 'force-static';
export const revalidate = 86400;

// Sends the whole English edition in one piece.
export function GET() {
  return new Response(llmsFull(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Language': languageTag('en') },
  });
}
