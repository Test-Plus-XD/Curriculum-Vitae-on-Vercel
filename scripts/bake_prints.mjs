// Photographs every live 3D piece in the pose in which it takes the place of its baked print, so that nobody sees the one replace the other. A
// piece does that where the connection was too slow for its entrance and the print already stands in for it. So the room that all of them reflect
// is held back here until that has happened.
//
//     npx next build, then npx next start -p 3100
//     node scripts/bake_prints.mjs http://localhost:3100 [part of a name]      needs playwright-core and Microsoft Edge
//
// Run it again after any change to a piece, to its lights or to the print pass. The prints go to public/images/press/. For the mobile it also
// says where the four strings end, as shares of the stage: those numbers belong in BAKED_ENDS in src/components/objets/rig.ts.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [, , origin, wanted = ''] = process.argv;
// The name of the print, the page on which the piece stands, its figure, and the window in which it is photographed at two pixels to one.
const PIECES = [
  ['hausmann', '/en/education', '.readymade-hausmann', 1440, 900],
  ['duchamp', '/en/projects', '.readymade-duchamp', 1440, 900],
  ['manray', '/en/not-a-page', '.readymade-manray', 1440, 900],
  ['sort', '/en', '.lead-type', 1440, 900],
  ['mobile-wide', '/en/projects', '.objets', 1440, 900],
  ['mobile-narrow', '/en/projects', '.objets', 390, 844],
].filter(([name]) => name.includes(wanted));

// Runs in the page. Keeps what the figure's canvas has drawn, and takes the picture in the moment in which the piece reports that it is ready.
// From the birth of that canvas on, the clock by which GSAP moves everything stands still, or the piece would already be a few frames on. Long
// waits are cut short, above all the one for the print.
function watch(selector) {
  const wait = window.setTimeout;
  window.setTimeout = (callback, time = 0, ...rest) => wait(callback, Math.min(time, 1200), ...rest);
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, options) {
    if (!/webgl/.test(kind)) return getContext.call(this, kind, options);
    if (this.closest(selector)) {
      const moment = Date.now();
      Date.now = () => moment;
    }
    return getContext.call(this, kind, { ...options, preserveDrawingBuffer: true });
  };
  new MutationObserver(() => {
    const figure = document.querySelector(selector);
    if (window.bakedPrint || figure?.getAttribute('data-state') !== 'ready') return;
    const [, , width, height] = figure.querySelector('.objets-rig')?.getAttribute('viewBox').split(' ').map(Number) ?? [];
    const share = (value, whole) => Number((value / whole).toFixed(4));
    window.bakedPrint = {
      picture: figure.querySelector('canvas').toDataURL('image/webp', 0.82),
      ends: Array.from(figure.querySelectorAll('[data-sling]'), (line) => [share(line.getAttribute('x2'), width), share(line.getAttribute('y2'), height)]),
    };
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
}

// An automated browser would get the still edition, which has no live pieces, hence the switch and the ordinary name.
const browser = await chromium.launch({ channel: 'msedge', args: ['--disable-blink-features=AutomationControlled', '--enable-gpu', '--ignore-gpu-blocklist'] });
const userAgent = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version().split('.')[0]}.0.0.0 Safari/537.36`;
for (const [name, path, selector, width, height] of PIECES) {
  const context = await browser.newContext({ viewport: { width, height }, screen: { width, height }, deviceScaleFactor: 2, userAgent });
  await context.addInitScript(watch, selector);
  let letIn = () => {};
  const stoodIn = new Promise((resolve) => {
    letIn = resolve;
  });
  await context.route('**/models/room.bin', async (route) => {
    await stoodIn;
    await route.continue();
  });
  const page = await context.newPage();
  await page.goto(`${origin}${path}?intro=0`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  await page.evaluate((figure) => document.querySelector(figure).scrollIntoView({ block: 'center', behavior: 'instant' }), selector);
  await page.waitForFunction((figure) => document.querySelector(figure).dataset.state === 'late', selector, { timeout: 40000 });
  letIn();
  await page.waitForFunction(() => window.bakedPrint, null, { timeout: 40000 });
  const { picture, ends } = await page.evaluate(() => window.bakedPrint);
  const bytes = Buffer.from(picture.split(',')[1], 'base64');
  writeFileSync(`public/images/press/${name}.webp`, bytes);
  console.log(name.padEnd(14), `${Math.round(bytes.length / 1024)} kB`, ends.length ? JSON.stringify(ends) : '');
  await context.close();
}
await browser.close();
