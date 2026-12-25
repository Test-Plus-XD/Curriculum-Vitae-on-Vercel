import { llmsIndex } from '@/lib/plain/llms';
import { languageTag } from '@/lib/seo';

// The index only changes when the records do, so it is written once per deployment.
export const dynamic = 'force-static';

// Sends the index of the site.
export function GET() {
  return new Response(llmsIndex(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Language': languageTag('en') },
  });
}
