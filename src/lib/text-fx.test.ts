import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  BAUHAUS_GLYPHS,
  GLITCH_CHARS,
  GLITCH_GLYPH_HOLD_MS,
  createGlitchCycler,
  createRandom,
  glitchFrame,
  glitchGlyph,
  glyphCount,
  initialDisplacement,
  makeDisplacements,
  segmentText,
  type Segment,
} from './text-fx';

// Puts the segments of a text back together.
const joinSegments = (segments: Segment[]) => segments.map((part) => (part.type === 'word' ? part.chars.join('') : part.type === 'space' ? ' ' : part.char)).join('');

describe('segmentText', () => {
  it('keeps English words whole and gives spaces their own segment', () => {
    expect(segmentText("NG Yu-Ham's CV")).toEqual([
      { type: 'word', chars: ['N', 'G'] },
      { type: 'space' },
      { type: 'word', chars: Array.from("Yu-Ham's") },
      { type: 'space' },
      { type: 'word', chars: ['C', 'V'] },
    ]);
  });

  it('splits Chinese into individually breakable characters', () => {
    expect(segmentText('吳宇涵')).toEqual([
      { type: 'char', char: '吳' },
      { type: 'char', char: '宇' },
      { type: 'char', char: '涵' },
    ]);
  });

  it('keeps a Chinese word of two characters whole where it stands alone', () => {
    expect(segmentText('Rice 倒米').at(-1)).toEqual({ type: 'word', chars: ['倒', '米'] });
    expect(segmentText('電子商貿')).toHaveLength(4);
  });

  it('is lossless for any text', async () => {
    await fc.assert(fc.property(fc.string({ unit: 'grapheme', maxLength: 60 }), (s) => joinSegments(segmentText(s)) === s));
    // The same with much more Chinese in it than chance would bring.
    const mixed = fc.string({ unit: fc.constantFrom('倒', '米', '字', 'a', 'B', ' ', '-', '（', '😀'), maxLength: 40 });
    await fc.assert(fc.property(mixed, (s) => joinSegments(segmentText(s)) === s));
  });

  it('never puts a space inside a word segment, nor Chinese beside Latin', async () => {
    const mixed = fc.string({ unit: fc.constantFrom('倒', '米', '字', 'a', 'B', ' ', '-'), maxLength: 40 });
    await fc.assert(
      fc.property(mixed, (s) =>
        segmentText(s).every((seg) => {
          if (seg.type !== 'word') return true;
          const chinese = seg.chars.filter((c) => /[一-鿿]/.test(c)).length;
          return !seg.chars.includes(' ') && (chinese === 0 || (chinese === 2 && seg.chars.length === 2));
        }),
      ),
    );
  });

  it('counts glyphs without spaces', () => {
    expect(glyphCount(segmentText('Pour Rice 倒米'))).toBe(10);
  });
});

describe('createRandom', () => {
  it('is deterministic for a seed and stays within [-1, 1]', () => {
    const a = createRandom(1999);
    const b = createRandom(1999);
    for (let i = 0; i < 200; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(-1);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe('displacements', () => {
  it('scales with intensity and clamps the first paint to ±2px', () => {
    const ds = makeDisplacements(40, 0.7, 7);
    expect(ds).toHaveLength(40);
    for (const d of ds) {
      expect(Math.abs(d.x)).toBeLessThanOrEqual(0.7 * 18);
      expect(Math.abs(d.rotate)).toBeLessThanOrEqual(0.7 * 18);
      const first = initialDisplacement(d, 0.7);
      expect(Math.abs(first.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(first.y)).toBeLessThanOrEqual(2);
    }
  });
});

describe('glitch', () => {
  it('uses only Bauhaus glyphs in Chinese mode', () => {
    for (let i = 0; i < 100; i++) expect(BAUHAUS_GLYPHS).toContain(glitchGlyph(true));
  });

  it('mixes Bauhaus and Cyrillic pools in English mode', () => {
    const seen = new Set(Array.from({ length: 400 }, () => glitchGlyph(false)));
    const pools = (ch: string) => [BAUHAUS_GLYPHS.includes(ch), GLITCH_CHARS.includes(ch)];
    expect([...seen].some((c) => pools(c)[0])).toBe(true);
    expect([...seen].some((c) => pools(c)[1])).toBe(true);
  });

  it('resolves characters left to right and preserves spaces', () => {
    const frame = glitchFrame('Hong Kong', 3, false);
    expect(frame.slice(0, 3)).toBe('Hon');
    expect(frame[4]).toBe(' ');
    expect(Array.from(frame)).toHaveLength(9);
    expect(glitchFrame('Hong Kong', 99, false)).toBe('Hong Kong');
  });

  it('holds each noise glyph for its hold time instead of changing every frame', () => {
    const hold = 100;
    const random = createRandom(42);
    const cycle = createGlitchCycler(true, hold, () => (random() + 1) / 2);
    const first = cycle('香港理工', 0, 0);
    // Within 70 % of the hold nothing may change, whatever the frame rate.
    for (let t = 16; t < hold * 0.7; t += 16) expect(cycle('香港理工', 0, t)).toBe(first);
    // After 130 % of the hold every glyph has been redrawn at least once (the pool may repeat a glyph).
    const later = Array.from({ length: 30 }, (_, k) => cycle('香港理工', 0, hold * 1.3 + k * hold * 1.3));
    expect(later.some((f) => f !== first)).toBe(true);
    expect(Array.from(first).every((ch) => BAUHAUS_GLYPHS.includes(ch))).toBe(true);
  });

  it('keeps resolved characters and spaces in the cycler', () => {
    const cycle = createGlitchCycler(false, GLITCH_GLYPH_HOLD_MS);
    const frame = cycle('Hong Kong', 3, 0);
    expect(frame.slice(0, 3)).toBe('Hon');
    expect(frame[4]).toBe(' ');
    expect(cycle('Hong Kong', 99, 5)).toBe('Hong Kong');
  });
});
