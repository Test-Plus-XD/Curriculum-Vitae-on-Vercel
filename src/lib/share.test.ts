import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { routing } from '@/i18n/routing';

// The size of a JPEG, read from its frame header.
function sizeOf(bytes: Buffer) {
  for (let at = 2; at < bytes.length; at += 2 + bytes.readUInt16BE(at + 2)) {
    const marker = bytes[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
  }
  return null;
}

describe('the share pictures', () => {
  // Chat apps leave out a picture that is much heavier than this.
  it.each(routing.locales)('exist for %s, at the size the metadata gives, and are light enough for a chat', (locale) => {
    const bytes = readFileSync(join(process.cwd(), 'public', 'images', 'share', `${locale}.jpg`));
    expect(sizeOf(bytes)).toEqual({ width: 1200, height: 630 });
    expect(bytes.length).toBeLessThan(300_000);
  });
});
