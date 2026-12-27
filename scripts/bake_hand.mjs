// Photographs the hand of the opening for whoever cannot have it in three dimensions, because there is no WebGL or the model came too late.
//
//     npx next dev -p 3100
//     node scripts/bake_hand.mjs http://localhost:3100      needs playwright-core and Microsoft Edge
//
// Run it again after a change to the hand, its pose, its light or the print pass. The picture goes to public/images/opening/hand.webp. It shows the
// hand and the arm alone, is twice as tall as the hand, and has the place of the ball in the middle, at 16 per cent of its height; the style sheet
// (`.op-print`) counts on that. Only the development server lets a script reach into the opening.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [, , origin] = process.argv;
// An upright window shows the whole arm. Its shorter side is 900 units of the layout (src/components/opening/layout.ts).
const [width, height] = [780, 1688];
const UNIT = width / 900;
// The picture in units, and how far down in it the ball lies.
const PICTURE = { width: 800, height: 1440 };
const BALL = 0.16;
// When it is taken: the hand shows what it has caught, and does not yet let go (src/components/opening/labels.ts).
const MOMENT = 3.82;

const browser = await chromium.launch({ channel: 'msedge', args: ['--disable-blink-features=AutomationControlled', '--enable-gpu', '--ignore-gpu-blocklist'] });
const userAgent = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version().split('.')[0]}.0.0.0 Safari/537.36`;
const context = await browser.newContext({ viewport: { width, height }, screen: { width: 2160, height: 3840 }, userAgent });
// three.js reports every scene to its developer tools, and here to us.
await context.addInitScript(() => {
  window.scenes = [];
  window.__THREE_DEVTOOLS__ = new EventTarget();
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => detail.isScene && window.scenes.push(detail));
});
const page = await context.newPage();
await page.goto(`${origin}/en?intro=1&at=${MOMENT}`);
await page.waitForFunction(() => window.__opening?.set()?.here().hand, null, { timeout: 60000 });
const picture = await page.evaluate(
  async ({ across, down, above, moment }) => {
    const set = window.__opening.set();
    await set.complete;
    const straight = { x: 0, y: 0, roll: 0, pitch: 0, yaw: 0, zoom: 1 };
    set.update(moment, { poster: straight, head: straight, collage: straight }, { instrument: false, head: false, hand: true });
    const arm = window.scenes.map((scene) => scene.getObjectByName('arm')).find(Boolean);
    // Everything goes but the arm and the lamps.
    for (let kept = arm; kept.parent; kept = kept.parent) for (const other of kept.parent.children) if (other !== kept && !other.isLight) other.visible = false;
    set.render();
    const { x, y } = set.seat();
    const cut = document.createElement('canvas');
    [cut.width, cut.height] = [across, down];
    const density = set.canvas.width / window.innerWidth;
    cut.getContext('2d').drawImage(set.canvas, (x - across / 2) * density, (y - above) * density, across * density, down * density, 0, 0, across, down);
    return cut.toDataURL('image/webp', 0.84);
  },
  { across: Math.round(PICTURE.width * UNIT), down: Math.round(PICTURE.height * UNIT), above: Math.round(PICTURE.height * BALL * UNIT), moment: MOMENT },
);
const file = Buffer.from(picture.split(',')[1], 'base64');
writeFileSync('public/images/opening/hand.webp', file);
console.log(`public/images/opening/hand.webp  ${Math.round(file.length / 1024)} KB`);
await browser.close();
