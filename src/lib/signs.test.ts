import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bi } from './i18n-text';
import { PROJECTS } from './projects';
import { hangSign, signLocale, signText } from './signs';

describe('the words of a sign', () => {
  it('are those of the other language', () => {
    expect(signLocale('en')).toBe('zh-hk');
    expect(signLocale('zh-hk')).toBe('en');
  });

  it('leave out brackets, what comes after "for", and the Latin part of a Chinese title', () => {
    expect(signText(bi('Pour Rice', 'Pour Rice 倒米'), 'zh-hk')).toBe('倒米');
    expect(signText(bi('2D Chess Game (Unity)', '2D 棋類遊戲（Unity）'), 'zh-hk')).toBe('棋類遊戲');
    expect(signText(bi('2D Chess Game (Unity)', '2D 棋類遊戲（Unity）'), 'en')).toBe('2D Chess Game');
    expect(signText(bi('Discord Auto-Reply for DeepSeek Harness', 'DeepSeek Harness Discord 自動回覆外掛'), 'en')).toBe('Discord Auto-Reply');
    expect(signText(bi('NØXELIA', 'NØXELIA'), 'zh-hk')).toBe('NØXELIA');
  });

  it('are there for every project, in one line and in one language', () => {
    for (const { id, title } of PROJECTS) {
      expect(signText(title, 'en'), id).toMatch(/^[\p{Script=Latin}\d][\p{Script=Latin}\d -]+$/u);
      expect(signText(title, 'zh-hk'), id).toMatch(/^(\p{Script=Han}{2,}|[\p{Script=Latin}\d ]+)$/u);
    }
  });
});

describe('the place of a sign', () => {
  const hanging = fc.record({ height: fc.integer({ min: 500, max: 2200 }), margin: fc.integer({ min: 100, max: 1300 }), head: fc.constant(68), scroll: fc.integer({ min: 0, max: 30_000 }) });
  const sign = fc.record({ length: fc.double({ min: 2, max: 16, noNaN: true }), chinese: fc.boolean() });

  it('is the margin, clear of the text', async () => {
    await fc.assert(
      fc.property(hanging, sign, (room, words) => {
        const { size, left } = hangSign(room, words)!;
        const heads = left + size * (words.chinese ? 1 : 0.885);
        expect(room.margin - heads).toBeGreaterThanOrEqual(Math.min(52, room.margin * 0.36) - 0.001);
        expect(heads).toBeGreaterThan(0);
      }),
    );
  });

  it('never leaves the window empty, and never runs with more than two fifths of the page’s speed', async () => {
    await fc.assert(
      fc.property(hanging, sign, fc.double({ min: 0, max: 1, noNaN: true }), (room, words, share) => {
        const { size, top, speed } = hangSign(room, words)!;
        const now = top + speed * room.scroll * share;
        expect(Math.abs(speed)).toBeLessThanOrEqual(0.4);
        expect(now).toBeLessThan(room.height);
        expect(now + size * words.length).toBeGreaterThan(room.head);
      }),
    );
  });

  it('shows the last letter by the foot of the page', () => {
    const room = { height: 1080, margin: 388, head: 68, scroll: 6000 };
    for (const words of [{ length: 2, chinese: true }, { length: 9, chinese: true }, { length: 4.6, chinese: false }, { length: 14, chinese: false }]) {
      const { size, top, speed } = hangSign(room, words)!;
      expect(top + speed * room.scroll + size * words.length).toBeCloseTo(room.height - 28, 0);
    }
  });

  it('shows the whole name at once where the sign has to stand still', async () => {
    await fc.assert(
      fc.property(hanging, sign, (room, words) => {
        const { size, top, speed } = hangSign({ ...room, scroll: 0 }, words)!;
        expect(speed).toBe(0);
        expect(top + size * words.length).toBeLessThanOrEqual(room.height - 28 + 0.001);
      }),
    );
  });

  it('is nowhere in a narrow window', () => {
    expect(hangSign({ height: 844, margin: 16, head: 60, scroll: 9000 }, { length: 2, chinese: true })).toBeNull();
    expect(hangSign({ height: 720, margin: 68, head: 68, scroll: 9000 }, { length: 2, chinese: true })).toBeNull();
  });
});
