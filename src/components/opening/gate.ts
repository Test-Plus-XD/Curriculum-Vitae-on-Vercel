// Browsers driven by a program, and crawlers and assistants by the names they fetch pages under. "Cubot" is a make of telephone, not a
// robot, and an assistant's own app may show the site to a person, so the bare names of the assistants are not enough.
const MACHINES = '(^|[^u])bot|youbot|crawl|spider|slurp|headless|lighthouse|google-inspection|googleother|chatgpt-user|claude-|perplexity-user';

// How long the page's own scripts may take before everything that they were to bring in is shown without them, in milliseconds.
export const ALIVE_MS = 10000;

/// The pre-paint gate. It runs as an inline script in <head>, before the first paint, and settles three things.
///
/// First, whether the visitor is a machine: an automated browser, a crawler or an assistant looking on somebody's behalf. It gets
/// the same page in its finished state, as a visitor who prefers reduced motion does: `<html>` is marked `data-still`, and
/// `lib/gsap.ts` and the style sheet then leave the animation out. The words are the same for everybody.
///
/// Second, whether this document opens with the title sequence:
/// - never under `prefers-reduced-motion: reduce`, and never for a machine;
/// - `?intro=1` forces it and `?intro=0` skips it, for testing and for sharing a link without it;
/// - otherwise only a fresh visit plays it: a reload, or a navigation that arrived from outside the site (no referrer, or another
///   origin). Language switches, links opened in a new tab from the site and back/forward loads all have a same-origin referrer
///   or a `back_forward` type, so they skip it.
///
/// Third, what becomes of a page whose scripts never come, because the connection breaks or somebody blocks them. The page change marks
/// `<html>` with `data-alive` as soon as it runs. If that has not happened after `ALIVE_MS`, the class `js-fx` goes, and with it every rule
/// that hides something in favour of an entrance: the baked prints then stand in the places of the 3D pieces.
///
/// When the title sequence plays, `<html>` gets `data-opening="on"` (CSS shows the overlay and locks the scroll) and `data-cover="on"`, so every
/// entrance animation waits for the opening's `fx:reveal`. It also preloads the two images the overlay paints first. Any error
/// leaves the page as it is: no opening. The body is a plain function body (it returns early) so tests can run it against stubs.
export const OPENING_GATE_BODY = `
var h = document.documentElement;
var q = /[?&]intro=([01])(?:&|$)/.exec(location.search);
if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
if (navigator.webdriver || /${MACHINES}/i.test(navigator.userAgent)) {
  h.setAttribute('data-still', '');
  return;
}
setTimeout(function () { if (!h.hasAttribute('data-alive')) h.classList.remove('js-fx'); }, ${ALIVE_MS});
var play;
if (q) {
  play = q[1] === '1';
} else {
  var nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
  var type = nav && nav.type;
  var same = false;
  try { same = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
  play = type === 'reload' || ((type === 'navigate' || !type) && !same);
}
if (!play) return;
h.setAttribute('data-opening', 'on');
h.setAttribute('data-cover', 'on');
['/images/opening/paper-crease.webp', '/images/opening/hand.webp'].forEach(function (href) {
  var link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = href;
  document.head.appendChild(link);
});
`;

export const OPENING_GATE = `(function(){try{${OPENING_GATE_BODY.replace(/\s*\n\s*/g, ' ')}}catch(e){}})();`;
