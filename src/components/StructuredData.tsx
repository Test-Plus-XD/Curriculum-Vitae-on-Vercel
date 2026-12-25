import type { Graph } from '@/lib/structured-data';

// Prints a page's structured data for search engines and assistants. It is data and not a script to run, so nothing shows on the
// page. Every "<" is written as an escape, or a text that holds "</script>" would end the element early.
export default function StructuredData({ data }: { data: Graph }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
