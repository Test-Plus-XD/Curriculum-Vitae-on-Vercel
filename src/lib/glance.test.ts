import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '../messages/en.json';
import zh from '../messages/zh-hk.json';
import { INVITATION } from './glance';

const SOURCE = join(process.cwd(), 'src');
const read = (name: string) => readFileSync(join(SOURCE, name), 'utf8');

// Every file that a designed page is made of: the routes that carry a language, and the components.
const DESIGNED = ['app/[locale]', 'components'].flatMap((folder) =>
  readdirSync(join(SOURCE, folder), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name) && !name.includes('.test.'))
    .map((name) => join(folder, name)),
);

describe('the two wishes', () => {
  it('print the job he is looking for on the poster, on the CV sheet and in the footer', () => {
    const page = read('app/[locale]/page.tsx');
    expect(page).toContain('WISH.sentence');
    expect(page).toContain('WISH.short');
    expect(read('components/Footer.tsx')).toContain('WISH.sentence');
  });

  it('leave the invitation off the designed pages, whose readers are already there', () => {
    expect(DESIGNED.length).toBeGreaterThan(100);
    for (const name of DESIGNED) expect(read(name), name).not.toMatch(/\bINVITATION\b/);
  });

  it('keep it out of every label, too, except the description that search results show', () => {
    for (const [messages, sentence] of [[en, INVITATION.en], [zh, INVITATION.zh]] as const) {
      const { meta, ...labels } = messages;
      expect(meta.cvDescription).toContain(sentence);
      expect(JSON.stringify(labels)).not.toContain(sentence);
    }
  });
});
