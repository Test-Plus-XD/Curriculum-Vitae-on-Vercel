import { sendAhead } from './components/readymade/ahead';

// Next.js runs this file before React takes the page over, which keeps the main thread busy for a good while. What a fresh visit opens with is sent
// for here, so that its files travel in that time.
sendAhead(window.location.pathname.replace(/^\/[^/]+/, '') || '/');
