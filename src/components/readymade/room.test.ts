import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { LARGEST, SMALLEST } from './room';

describe('the baked room', () => {
  it('holds three bytes for every pixel of six faces at every level', () => {
    const bytes = inflateRawSync(readFileSync(join(process.cwd(), 'public', 'models', 'room.bin')));
    let pixels = 0;
    for (let size = LARGEST; size >= SMALLEST; size /= 2) pixels += 6 * size * size;
    expect(bytes.length).toBe(pixels * 3);
    // A room with lamps and shadows, not an empty or a blown-out one.
    expect(Math.min(...bytes)).toBeLessThan(80);
    expect(Math.max(...bytes)).toBeGreaterThan(190);
  });
});
