import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CUTS } from './cuts';

const IMAGES = join(process.cwd(), 'public', 'images');

// The size of a WebP picture with transparency, read from its header: both sides are stored less one, in three bytes each.
function sizeOf(file: string) {
  const bytes = readFileSync(join(IMAGES, file));
  const kind = bytes.toString('latin1', 12, 16);
  // A lossless picture packs both numbers into 28 bits; the other kind gives each three bytes.
  if (kind === 'VP8L') {
    const packed = bytes.readUInt32LE(21);
    return { width: (packed & 0x3fff) + 1, height: ((packed >>> 14) & 0x3fff) + 1 };
  }
  expect(kind, file).toBe('VP8X');
  return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
}

describe('printers’ cuts', () => {
  it('have a file of exactly the size they are listed with', () => {
    for (const { file, width, height } of Object.values(CUTS)) {
      expect(existsSync(join(IMAGES, file)), file).toBe(true);
      expect(sizeOf(file), file).toEqual({ width, height });
    }
  });

  it('are all credited, and none is kept that the site does not use', () => {
    const credits = readFileSync(join(IMAGES, 'cuts', 'CREDITS.txt'), 'utf8');
    const kept = readdirSync(join(IMAGES, 'cuts')).filter((name) => name.endsWith('.webp'));
    const used = Object.values(CUTS).flatMap(({ file }) => (file.startsWith('cuts/') ? [file.slice('cuts/'.length)] : []));
    expect(kept.sort()).toEqual(used.sort());
    for (const name of kept) expect(credits, name).toContain(name);
  });
});
