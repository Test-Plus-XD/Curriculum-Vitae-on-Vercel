import { callOff, sendForSet } from './components/opening/ahead';
import { sendAhead } from './components/readymade/ahead';

// Next.js runs this file before React takes the page over, which keeps the main thread busy for a good while. What a fresh visit opens with is sent
// for here, so that its files travel in that time.
const page = window.location.pathname.replace(/^\/[^/]+/, '') || '/';

// Where the title sequence plays, its things come first, and what stands on the page itself follows as soon as they are all there.
if (document.documentElement.dataset.opening === 'on' && !callOff()) {
  sendForSet()
    .then(({ complete }) => complete)
    .catch(() => {})
    .then(() => sendAhead(page));
} else sendAhead(page);
