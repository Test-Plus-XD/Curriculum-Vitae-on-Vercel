import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

// Sends an address without a language, such as /projects, to the same page in the visitor's language.
export default createMiddleware(routing);

// Only addresses that have no language yet need that. Pages that carry one, files (anything with a dot) and Next's own addresses
// are served as they are. The dot takes two backslashes: with one it stands for any character, and nothing but the root matches.
export const config = {
  matcher: ['/((?!_next|_vercel|api|(?:en|zh-hk)(?:/|$)|.*\\..*).*)'],
};
