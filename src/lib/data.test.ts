import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '../messages/en.json';
import zh from '../messages/zh-hk.json';
import {
  PROJECTS,
  PROJECT_IDS,
  FEATURED_IDS,
  buildTimeline,
  getProject,
  latestFiling,
  paginateEdition,
} from './projects';
import { CASE_FILES, getCaseFile } from './casefiles';
import { scansFor } from '../components/opening/things';
import { REPO_POSTERS } from '../components/posters';
import { ALL_COURSES, SEMESTERS, PROGRAMME, getCourse } from './education';
import { SKILL_GROUPS, EXPERIENCE, ACHIEVEMENTS } from './cv';
import { parseYouTube } from './youtube';
import type { Bilingual } from './i18n-text';

// Walk any value and collect every { en, zh } pair inside it.
function bilinguals(value: unknown, out: Bilingual[] = []): Bilingual[] {
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (typeof o.en === 'string' && typeof o.zh === 'string') out.push(o as unknown as Bilingual);
    else Object.values(o).forEach((v) => bilinguals(v, out));
  }
  return out;
}

describe('projects', () => {
  it('has fifteen projects with unique ids', () => {
    expect(PROJECTS).toHaveLength(15);
    expect(new Set(PROJECT_IDS).size).toBe(PROJECT_IDS.length);
  });

  it('has 30 distinct, parseable videos', () => {
    const ids = PROJECTS.flatMap((p) => p.videos).map((v) => parseYouTube(v.url)?.id);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(30);
  });

  it('only references courses that exist', () => {
    for (const p of PROJECTS) for (const code of p.courses) expect(getCourse(code), `${p.id} → ${code}`).toBeDefined();
    for (const p of PROJECTS) for (const pl of p.platforms ?? []) if (pl.course) expect(getCourse(pl.course)).toBeDefined();
  });

  it('features projects that exist, and folds the Swift iOS app into Pour Rice', () => {
    for (const id of FEATURED_IDS) expect(getProject(id)).toBeDefined();
    expect(getProject('pourrice-ios')).toBeUndefined();
    expect(getProject('pourrice')!.videos).toHaveLength(12);
  });

  it('uses valid ISO dates and https repository links', () => {
    for (const p of PROJECTS) {
      for (const e of buildTimeline(p)) expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const r of p.repos) expect(r.url).toMatch(/^https:\/\/github\.com\//);
    }
  });

  it('builds timelines newest first, with a same-day milestone after that day’s videos', () => {
    for (const p of PROJECTS) {
      const entries = buildTimeline(p);
      const dates = entries.map((e) => e.date);
      expect([...dates].sort().reverse()).toEqual(dates);
      entries.forEach((e, i) => {
        const next = entries[i + 1];
        if (next && next.date === e.date) expect(e.type === 'milestone' && next.type === 'video').toBe(false);
      });
    }
    // Pour Rice: the latest video leads, the October 2025 start milestone closes the list.
    const pourRice = buildTimeline(getProject('pourrice')!);
    expect(pourRice[0].date).toBe('2026-05-07');
    expect(pourRice.at(-1)?.type).toBe('milestone');
  });

  it('lays the projects out as newspaper pages: three on the front, four after', () => {
    expect(paginateEdition(PROJECTS).map((page) => page.length)).toEqual([3, 4, 4, 4]);
    expect(paginateEdition(PROJECTS).flat()).toEqual(PROJECTS);
    expect(paginateEdition([1, 2, 3, 4, 5])).toEqual([[1, 2, 3], [4, 5]]);
    expect(paginateEdition([1])).toEqual([[1]]);
    expect(paginateEdition([])).toEqual([[]]);
  });

  it('dates the edition by its latest filing', () => {
    const dates = PROJECTS.flatMap((p) => [...p.videos, ...p.milestones].map((e) => e.date));
    const latest = latestFiling(PROJECTS)!;
    expect(dates).toContain(latest);
    expect(dates.every((d) => d <= latest)).toBe(true);
    expect(latestFiling([])).toBeUndefined();
  });

  // The real repository of each private project, kept apart from its route id: the two need not match.
  const PRIVATE_REPOSITORIES: Record<string, string> = { vtuberx: 'keithku321/vtuberX' };

  it('never links a private collaboration', () => {
    for (const project of PROJECTS.filter((p) => p.coauthored?.visibility === 'private')) {
      const repository = PRIVATE_REPOSITORIES[project.id];
      expect(repository, `${project.id}: list its private repository`).toBeDefined();
      expect(project.repos).toHaveLength(0);
      expect(project.live).toBeUndefined();
      const file = getCaseFile(project.id);
      expect(file?.exhibits ?? []).toHaveLength(0);
      // The prose may describe the work, but never point into the repository: no links, no file paths, no
      // commit hashes (hexadecimal runs that contain a letter and a digit, so plain counts still pass) and no slug.
      const prose = bilinguals(file ? [file.role, file.contributions, file.flow, file.dispatches] : []).flatMap((b) => [b.en, b.zh]);
      const slug = repository.split('/')[1];
      for (const text of prose) {
        expect(text, project.id).not.toMatch(/https?:\/\/|www\./i);
        expect(text, project.id).not.toMatch(/(?:^|[\s(])(?:[\w.-]+\/)+[\w.-]+\.(?:py|ts|tsx|js|jsx|json|ya?ml|toml|md|txt|cfg|ini|env)\b|\b[A-Za-z]:\x5c/);
        expect(text, project.id).not.toMatch(/\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b/);
        expect(text.toLowerCase(), project.id).not.toContain(repository.toLowerCase());
        expect(text.toLowerCase(), project.id).not.toContain(slug.toLowerCase());
      }
    }
  });
});

describe('animated abstracts', () => {
  const ABSTRACTS = join(process.cwd(), 'src', 'components', 'abstracts');
  const workPath = (id: string) => join(ABSTRACTS, 'works', `${id}.tsx`);

  // A page ships only its own drawing, so a project missing from the index would simply lose its abstract.
  it('has a work for every project, listed in the index', () => {
    const index = readFileSync(join(ABSTRACTS, 'index.tsx'), 'utf8');
    for (const id of PROJECT_IDS) {
      expect(existsSync(workPath(id)), id).toBe(true);
      expect(index, id).toContain(`./works/${id}'`);
    }
  });

  // Several works can share a page, and the server must render the same frame as the client: ids and defs would
  // collide across them, while randomness and timers would make the loop differ from its markup.
  it('keeps every work free of ids, defs, url(), randomness and timers', () => {
    for (const id of PROJECT_IDS) {
      const source = readFileSync(workPath(id), 'utf8');
      expect(source, id).not.toMatch(/\bid=|<defs|url\(|Math\.random|setTimeout/);
    }
  });
});

describe('readymade models', () => {
  // The CC0 models the readymades load from /public/models (see CREDITS.txt there).
  const MODELS = [
    'marble_bust_01', 'vintage_pocket_watch', 'measuring_tape_01', 'round_spectacles', 'painted_wooden_stool',
    'cross_pein_hammer', 'wooden_spoon', 'vintage_stapler', 'vintage_telephone_wall_clock',
    // The opening's hand (MIT, not Poly Haven): no textures at all.
    'generic_hand',
  ];

  // The description at the head of a packed model, which says what the rest of the file holds.
  const read = (name: string, folder = '') => {
    const file = readFileSync(join(process.cwd(), 'public', 'models', folder, `${name}.glb`));
    expect(file.toString('latin1', 0, 4), name).toBe('glTF');
    expect(file.readUInt32LE(8), name).toBe(file.length);
    return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
  };

  it('ships every model as one file, with its numbers and its pictures inside', () => {
    for (const name of MODELS) {
      const model = read(name);
      for (const { uri } of [...model.buffers, ...(model.images ?? [])]) expect(uri, name).toBeUndefined();
      for (const { byteOffset = 0, byteLength } of model.bufferViews) expect(byteOffset + byteLength, name).toBeLessThanOrEqual(model.buffers[0].byteLength);
    }
  });

  // Glass and clear coats would cost programs of their own (readymade/print.ts), and the print does not show them.
  it('leaves out what a print does not show', () => {
    for (const name of MODELS) {
      const model = read(name);
      expect((model.extensionsUsed ?? []).filter((extension: string) => extension.startsWith('KHR_materials')), name).toEqual([]);
      for (const material of model.materials ?? []) expect(material.alphaMode ?? 'OPAQUE', name).toBe('OPAQUE');
    }
  });

  // The pieces are composed by measure, so a copy may differ from its scan in nothing but the number of triangles.
  it('keeps a lighter copy of every scan with the same parts and the same size', () => {
    for (const name of MODELS) {
      const [scan, copy] = [read(name), read(name, 'light')];
      expect(copy.nodes, name).toEqual(scan.nodes);
      expect(copy.materials, name).toEqual(scan.materials);
      const parts = (model: typeof scan) => model.meshes.flatMap((mesh: typeof scan) => mesh.primitives);
      parts(scan).forEach((part: typeof scan, index: number) => {
        const twin = parts(copy)[index];
        expect(copy.accessors[twin.indices].count, name).toBeLessThanOrEqual(scan.accessors[part.indices].count);
        const [full, light] = [scan.accessors[part.attributes.POSITION], copy.accessors[twin.attributes.POSITION]];
        const size = Math.max(...[0, 1, 2].map((axis) => full.max[axis] - full.min[axis]));
        for (const axis of [0, 1, 2]) {
          expect(Math.abs(light.min[axis] - full.min[axis]) / size, `${name}, part ${index}`).toBeLessThan(0.01);
          expect(Math.abs(light.max[axis] - full.max[axis]) / size, `${name}, part ${index}`).toBeLessThan(0.01);
        }
      });
    }
  });

  // In the place of texture coordinates (see scripts/refine_hand.mjs); without them the hand would be black, and with one light for all it would have no
  // folds.
  it('says of every corner of the hand how much light it gets', () => {
    for (const folder of ['', 'light']) {
      const { accessors, bufferViews, meshes } = read('generic_hand', folder);
      const { TEXCOORD_0, POSITION } = meshes[0].primitives[0].attributes;
      const light = accessors[TEXCOORD_0];
      expect(light).toMatchObject({ type: 'VEC2', normalized: true, count: accessors[POSITION].count });
      const file = readFileSync(join(process.cwd(), 'public', 'models', folder, 'generic_hand.glb'));
      const { byteOffset = 0, byteStride } = bufferViews[light.bufferView];
      // The numbers begin after the two heads of the file and its description.
      const start = 28 + file.readUInt32LE(12) + byteOffset + (light.byteOffset ?? 0);
      const [bytes, most] = light.componentType === 5121 ? [1, 255] : [2, 65535];
      const shares = Array.from({ length: light.count }, (_, corner) => file.readUIntLE(start + corner * (byteStride ?? bytes * 2), bytes) / most);
      expect(Math.max(...shares), folder).toBeGreaterThan(0.9);
      expect(Math.min(...shares), folder).toBeLessThan(0.45);
      expect(shares.filter((share) => share > 0.6).length / shares.length, folder).toBeGreaterThan(0.4);
    }
  });

  it('has every scan of the opening', () => {
    for (const model of scansFor(false)) expect(MODELS).toContain(model);
    // Whoever saves data gets the hand alone.
    expect(scansFor(true)).toEqual(['generic_hand']);
  });

  it('credits every model', () => {
    const credits = readFileSync(join(process.cwd(), 'public', 'models', 'CREDITS.txt'), 'utf8');
    for (const name of MODELS) expect(credits).toContain(name);
  });
});

describe('education', () => {
  it('lists 19 courses over four semesters', () => {
    expect(SEMESTERS).toHaveLength(4);
    expect(ALL_COURSES).toHaveLength(19);
    expect(new Set(ALL_COURSES.map((c) => c.code)).size).toBe(19);
  });

  it('records the final results', () => {
    expect(PROGRAMME.cgpa).toBe(3.8);
    expect(PROGRAMME.finalTermGpa).toBe(4.1);
    expect(SEMESTERS[3].courses.every((c) => c.grade && c.credits)).toBe(true);
  });
});

describe('bilingual content', () => {
  it('fills both languages everywhere', () => {
    const all = bilinguals([PROJECTS, CASE_FILES, SEMESTERS, PROGRAMME, SKILL_GROUPS, EXPERIENCE, ACHIEVEMENTS]);
    expect(all.length).toBeGreaterThan(100);
    for (const b of all) {
      expect(b.en.trim(), JSON.stringify(b)).not.toBe('');
      expect(b.zh.trim(), JSON.stringify(b)).not.toBe('');
    }
  });

  it('has the same message keys in both locales', () => {
    const keys = (o: object, prefix = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
    expect(keys(zh).sort()).toEqual(keys(en).sort());
  });

  it('uses the same placeholders in both locales', () => {
    const entries = (o: object, prefix = ''): [string, string][] =>
      Object.entries(o).flatMap(([k, v]) =>
        v && typeof v === 'object' ? entries(v, `${prefix}${k}.`) : [[`${prefix}${k}`, String(v)] as [string, string]],
      );
    const zhText = new Map(entries(zh));
    // The names inside braces: {year}, {count, plural, …} and {section, select, …} all count.
    const placeholders = (text: string) =>
      Array.from(new Set(Array.from(text.matchAll(/\{\s*([A-Za-z_]\w*)\s*[,}]/g), (m) => m[1]))).sort();
    for (const [key, text] of entries(en)) {
      expect(placeholders(zhText.get(key) ?? ''), key).toEqual(placeholders(text));
    }
  });

  it('labels every readymade in both languages', () => {
    for (const work of ['hausmann', 'duchamp', 'manray'] as const) {
      for (const messages of [en, zh]) {
        const label = messages.readymade[work];
        for (const key of ['artist', 'title', 'note', 'action'] as const) expect(label[key].trim(), `${work}.${key}`).not.toBe('');
      }
    }
  });

  it('words the opening in both languages', () => {
    for (const messages of [en, zh]) {
      for (const key of ['skip', 'caption', 'slugTop', 'slugBottom', 'strip'] as const) expect(messages.opening[key].trim(), key).not.toBe('');
    }
  });

  it('uses British spelling in English copy', () => {
    const english = [JSON.stringify(en), ...bilinguals([PROJECTS, CASE_FILES, SKILL_GROUPS, EXPERIENCE, ACHIEVEMENTS]).map((b) => b.en)].join(' ');
    expect(english).not.toMatch(/\b(color|center|organization|organize|program\b|behavior|labeled|labeling|modeled|enrollment|optimize|analyze)\b/i);
  });
});

describe('case files', () => {
  it('belong to real projects', () => {
    for (const id of Object.keys(CASE_FILES)) expect(getProject(id), id).toBeDefined();
  });

  it('only show exhibits that exist on disk', () => {
    for (const file of Object.values(CASE_FILES)) {
      for (const exhibit of file.exhibits ?? []) expect(existsSync(join(process.cwd(), 'public', exhibit.src)), exhibit.src).toBe(true);
    }
  });

  it('give every project without a video a repository poster', () => {
    for (const project of PROJECTS.filter((p) => p.videos.length === 0)) expect(REPO_POSTERS[project.id], project.id).toBeDefined();
  });
});
