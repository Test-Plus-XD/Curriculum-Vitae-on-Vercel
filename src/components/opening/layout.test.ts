import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { GRASP, HAND_LENGTH } from './hand';
import { READABLE, STRAIGHT, appears, collageFor, frameFor, passageFor, posterFor, tableView, transformFor } from './layout';

// Any window in which somebody might open the site, in CSS pixels, from a small phone on its side to a large screen.
const windows = fc.record({ width: fc.integer({ min: 320, max: 3840 }), height: fc.integer({ min: 320, max: 2160 }) });
const lines = fc.constantFrom(1, 2);
// The corner in which the button that skips the sequence lies, in CSS pixels.
const SKIP = { width: 130, height: 50 };

describe('the layout of the opening', () => {
  it('keeps the name and the line of type inside the window, flat and when the sheet tips back', async () => {
    await fc.assert(
      fc.property(windows, lines, ({ width, height }, most) => {
        const frame = frameFor(width, height);
        const { name, slug, bar } = posterFor(frame, most);
        expect(name.height).toBeGreaterThan(40);
        expect(name.y - name.height / 2).toBeGreaterThan(bar.y);
        expect(name.y + name.height / 2).toBeLessThan(frame.height);
        expect(slug.y + slug.size * 1.6).toBeLessThan(frame.height);
        expect(slug.size * frame.unit).toBeGreaterThanOrEqual(12.49);
        // In an upright window the line stands under the name, and in a wide one at the top.
        if (frame.tall) expect(slug.y - slug.size).toBeGreaterThan(name.y + name.height / 2);
        const view = tableView(frame, { ...posterFor(frame, most) });
        for (const side of [-1, 1]) {
          for (const edge of [-1, 1]) {
            const seen = appears(frame, view, { x: name.x + (side * name.width) / 2, y: name.y + (edge * name.height) / 2 });
            expect(seen.x).toBeGreaterThan(0);
            expect(seen.x).toBeLessThan(frame.width);
            expect(seen.y).toBeLessThan(frame.height);
          }
        }
      }),
    );
  });

  it('shows the mark on the forehead whole, and covers the mouth with the lettering but not the eyes', async () => {
    await fc.assert(
      fc.property(windows, ({ width, height }) => {
        const frame = frameFor(width, height);
        const { head, letters, slab, stop, end } = passageFor(frame);
        const share = (y: number) => (y - (head.y - head.height / 2)) / head.height;
        // The card ends a ninth of the head above the crown. The eyes lie at a quarter of it, the mouth at four tenths, the chin at a half.
        expect(head.y - head.height * 0.61).toBeGreaterThan(0);
        const { y, width: across, height: tallest } = letters;
        expect(share(y)).toBeCloseTo(0.42, 1);
        expect(share(y - tallest / 2)).toBeGreaterThan(0.26);
        expect(across).toBeLessThan(frame.width);
        // Black as far as the eye reaches while the camera rests, and gone when it has arrived.
        const way = frame.tall ? frame.height : frame.width;
        expect(slab.from).toBeLessThan(stop);
        expect(slab.to).toBeGreaterThan(stop + way * 1.05);
        expect(slab.from).toBeGreaterThanOrEqual(way);
        expect(slab.to).toBeLessThanOrEqual(end);
      }),
    );
  });

  it('leaves the button that skips the sequence its corner on a phone', () => {
    for (const [width, height] of [[390, 844], [390, 664], [360, 600], [430, 932]]) {
      const frame = frameFor(width, height);
      const { head } = passageFor(frame);
      expect((head.y - head.height * 0.61) * frame.unit, `${width}x${height}`).toBeGreaterThan(SKIP.height);
      const { label } = collageFor(frame);
      expect(label.size * frame.unit).toBeGreaterThanOrEqual(12.49);
    }
  });

  it('leaves the hole in the sun, and pulls Sputnik far enough out of it to show it', async () => {
    await fc.assert(
      fc.property(windows, ({ width, height }) => {
        const { sun, hole, world, hand, title, label } = collageFor(frameFor(width, height));
        const apart = Math.hypot(hole.x - sun.x, hole.y - sun.y);
        // With its flaps and cracks the hole is 1.76 times as large.
        expect(apart + hole.r * 1.76).toBeLessThan(sun.r * 1.03);
        expect(hole.r).toBeGreaterThan(world.ball * 1.4);
        // The ball is as large as the one round which the fingers were bent.
        expect(world.ball / hand).toBeCloseTo(GRASP / HAND_LENGTH, 3);
        expect(Math.hypot(hole.x - world.x, hole.y - world.y)).toBeGreaterThan(world.ball * 0.8);
        // The strips with lettering stay inside the window, although the camera comes a little nearer, and the sign keeps its first letter.
        const middle = frameFor(width, height).width / 2;
        expect((title.x + title.width - middle) * 1.07).toBeLessThan(middle * 1.03);
        expect((label.x - middle) * 1.07).toBeGreaterThan(middle * -1.05);
        const frame = frameFor(width, height);
        const nearest = { ...STRAIGHT, pitch: -2, yaw: frame.tall ? -3 : -5, zoom: 1.07 };
        if (width < height * 4) expect(appears(frame, nearest, { x: title.x + title.width / 2, y: title.top }).y).toBeGreaterThan(5);
        expect(title.room).toBeGreaterThan(300);
        // Nothing that floats beside the hand lies on the sign.
        if (frame.tall) expect(world.x + world.orbit.across * 0.98 + world.thing * 0.45).toBeLessThan(title.x + title.width * 0.16);
      }),
    );
  });

  it('leaves the label room for the whole name in the usual windows', () => {
    for (const [width, height] of [[1366, 768], [1440, 900], [1536, 730], [2320, 1230], [2560, 1080], [1024, 768], [768, 1024], [390, 844], [390, 664], [360, 640]]) {
      const frame = frameFor(width, height);
      const { label } = collageFor(frame);
      // The longer of the two names is about eighteen times as long as its type is high.
      expect(Math.min(label.size, label.room / 18) * frame.unit, `${width}x${height}`).toBeGreaterThan(READABLE - 0.1);
    }
  });

  it('leaves the paper where it is as long as it is looked at straight, however high it stands', async () => {
    await fc.assert(
      fc.property(windows, fc.integer({ min: 0, max: 400 }), ({ width, height }, rise) => {
        const frame = frameFor(width, height);
        const place = appears(frame, STRAIGHT, { x: 120, y: 80 });
        expect(place.x).toBeCloseTo(120);
        expect(place.y).toBeCloseTo(80);
        const [, forward, smaller] = /translateZ\(([\d.]+)px\) scale\(([\d.]+)\)$/.exec(transformFor(frame, STRAIGHT, rise + 1)) ?? [];
        // What stands nearer is made smaller by as much as the perspective enlarges it.
        const distance = Number(/perspective\(([\d.]+)px\)/.exec(transformFor(frame, STRAIGHT))![1]);
        expect((Number(smaller) * distance) / (distance - Number(forward))).toBeCloseTo(1);
      }),
    );
  });
});
