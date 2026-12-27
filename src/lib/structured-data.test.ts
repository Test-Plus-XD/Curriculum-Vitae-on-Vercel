import { describe, expect, it } from 'vitest';
import { routing } from '@/i18n/routing';
import { ACHIEVEMENTS } from './cv';
import { ALL_COURSES } from './education';
import { CONTACTS, PROFILE, SITE } from './profile';
import { PROJECTS, getProject } from './projects';
import { cvData, educationData, projectData, projectsData, type Graph, type Thing } from './structured-data';
import { parseYouTube } from './youtube';

/// Checks that the structured data is complete enough for a search engine to use, that it says nothing the pages do not say, and
/// that nothing private is in it.

// The structured data of every page in both languages, as a reader receives it: after a trip through JSON.
const PAGES = routing.locales.flatMap((locale) =>
  [
    { name: 'CV', data: cvData(locale) },
    { name: 'education', data: educationData(locale) },
    { name: 'projects', data: projectsData(locale) },
    ...PROJECTS.map((project) => ({ name: project.id, data: projectData(project, locale) })),
  ].map(({ name, data }) => ({ locale, name: `${name} (${locale})`, data: JSON.parse(JSON.stringify(data)) as Graph })),
);

// Every object inside a value, the value itself included.
function things(value: unknown): Thing[] {
  if (Array.isArray(value)) return value.flatMap(things);
  if (value === null || typeof value !== 'object') return [];
  return [value as Thing, ...Object.values(value).flatMap(things)];
}

// Every property with its name, however deep it lies.
const properties = (data: Graph) => things(data).flatMap((thing) => Object.entries(thing));

// All the objects of one type.
const ofType = (data: Graph, type: string) => things(data).filter((thing) => thing['@type'] === type);

// Whether an object only points to another one by its address.
const isReference = (thing: Thing) => Object.keys(thing).join() === '@id';

describe('structured data', () => {
  it('has a graph for every page, with nothing left empty', () => {
    for (const { name, data } of PAGES) {
      expect(data['@context'], name).toBe('https://schema.org');
      for (const [property, value] of properties(data)) {
        expect(value, `${name}: ${property}`).not.toBe('');
        expect(value, `${name}: ${property}`).not.toEqual([]);
        expect(value, `${name}: ${property}`).not.toBeNull();
        if (typeof value === 'string') expect(value, `${name}: ${property}`).not.toMatch(/undefined|\{\w+\}|\[object/);
      }
    }
  });

  it('gives every object a type, or points to one in the same graph', () => {
    for (const { name, data } of PAGES) {
      const all = data['@graph'].flatMap(things);
      const known = new Set(all.filter((thing) => !isReference(thing)).map((thing) => thing['@id']));
      for (const thing of all) {
        if (isReference(thing)) expect(known.has(thing['@id']), `${name}: ${thing['@id']}`).toBe(true);
        else expect(thing['@type'], name).toBeTypeOf('string');
      }
    }
  });

  it('writes every address in full', () => {
    const addressed = ['@id', 'url', 'item', 'sameAs', 'codeRepository', 'embedUrl', 'thumbnailUrl'];
    for (const { name, data } of PAGES) {
      for (const [property, value] of properties(data).filter(([key]) => addressed.includes(key))) {
        for (const address of [value].flat().filter((entry) => typeof entry === 'string')) expect(address, `${name}: ${property}`).toMatch(/^https:\/\/\S+$/);
      }
    }
  });

  it('says whose profile the CV is, and how to reach him', () => {
    for (const locale of routing.locales) {
      const [profile] = ofType(cvData(locale), 'ProfilePage');
      const person = profile.mainEntity as Thing;
      expect(person['@type']).toBe('Person');
      expect(person.name).toBe(PROFILE.name.en);
      expect(person.alternateName).toContain(PROFILE.name.zh);
      expect(person.email).toBe(CONTACTS.find(({ kind }) => kind === 'email')!.label);
      expect(person.sameAs).toHaveLength(3);
      for (const property of ['jobTitle', 'description', 'alumniOf', 'hasCredential', 'worksFor', 'knowsLanguage', 'knowsAbout']) expect(person, property).toHaveProperty(property);
    }
  });

  it('calls only the contest result an award, not the certificates of participation', () => {
    const person = ofType(cvData('en'), 'ProfilePage')[0].mainEntity as Thing;
    const awards = person.award as string[];
    expect(awards.length).toBeGreaterThan(0);
    expect(awards.length).toBeLessThan(ACHIEVEMENTS.length);
    expect(awards.join()).not.toMatch(/participation/i);
  });

  it('lists every course and every project', () => {
    for (const locale of routing.locales) {
      expect(ofType(educationData(locale), 'Course').map((course) => course.courseCode)).toEqual(ALL_COURSES.map((course) => course.code));
      const [list] = ofType(projectsData(locale), 'ItemList');
      const items = list.itemListElement as { position: number; item: Thing }[];
      expect(list.numberOfItems).toBe(PROJECTS.length);
      expect(items.map(({ position }) => position)).toEqual(PROJECTS.map((_, index) => index + 1));
      expect(items.map(({ item }) => item.url)).toEqual(PROJECTS.map((project) => `${SITE.url}/${locale}/projects/${project.id}`));
    }
  });

  it('leads back from every page below the CV', () => {
    for (const { name, locale, data } of PAGES.filter((page) => !page.name.startsWith('CV'))) {
      const [trail] = ofType(data, 'BreadcrumbList');
      const steps = trail.itemListElement as { position: number; name: string; item: string }[];
      expect(steps.length, name).toBeGreaterThan(1);
      expect(steps.map(({ position }) => position), name).toEqual(steps.map((_, index) => index + 1));
      expect(steps[0].item, name).toBe(`${SITE.url}/${locale}`);
      for (const step of steps) expect(step.name, name).toBeTruthy();
    }
  });

  it('describes every video with what a search engine needs to list it', () => {
    for (const locale of routing.locales) {
      const films = PROJECTS.flatMap((project) => ofType(projectData(project, locale), 'VideoObject'));
      expect(films.map((film) => parseYouTube(film.url as string)?.id).sort()).toEqual(
        PROJECTS.flatMap((project) => project.videos).map((video) => parseYouTube(video.url)?.id).sort(),
      );
      for (const film of films) {
        for (const property of ['name', 'description', 'thumbnailUrl', 'embedUrl']) expect(film[property], `${film.url}: ${property}`).toBeTruthy();
        expect(film.uploadDate).toMatch(/^\d{4}-\d{2}-\d{2}T00:00:00\+08:00$/);
      }
    }
  });
});

describe('structured data and privacy', () => {
  it('leaves out his date of birth, his age, his telephone number and any street address', () => {
    const telephone = CONTACTS.find(({ kind }) => kind === 'phone')!.label.replace(/\D/g, '');
    for (const { name, data } of PAGES) {
      expect(properties(data).flatMap(([property]) => (/birth|^age$|telephone|address/i.test(property) ? [property] : [])), name).toEqual([]);
      expect(JSON.stringify(data).replace(/[\s+-]/g, ''), name).not.toContain(telephone);
    }
  });

  it('names the owner of a shared repository, and links it only if it is public', () => {
    for (const project of PROJECTS.filter(({ coauthored }) => coauthored)) {
      for (const locale of routing.locales) {
        const [page] = ofType(projectData(project, locale), 'WebPage');
        const work = page.mainEntity as Thing;
        const owner = project.coauthored!.owner;
        expect((work.author as Thing[]).map((author) => author.name)).toEqual([PROFILE.name.en, owner]);
        if (project.coauthored!.visibility === 'public') continue;
        expect(work).not.toHaveProperty('codeRepository');
        expect(JSON.stringify(work)).not.toMatch(new RegExp(`github\\.com/${owner}`, 'i'));
      }
    }
  });

  it('credits a project without a co-author to him alone', () => {
    const [page] = ofType(projectData(getProject('pourrice')!, 'en'), 'WebPage');
    expect((page.mainEntity as Thing).author).toHaveLength(1);
  });
});

describe('structured data as text', () => {
  // The names of the types are schema.org's own words, and those are American.
  it('uses British spelling', () => {
    for (const { name, data } of PAGES.filter(({ locale }) => locale === 'en')) {
      const texts = properties(data).flatMap(([property, value]) => (typeof value === 'string' && !property.startsWith('@') ? [value] : []));
      for (const text of texts) expect(text, name).not.toMatch(/\b(color|center|organization|organize|program|behavior|labeled|labeling|modeled|enrollment|optimize|analyze)\b/i);
    }
  });

  it('says in each language which one it is in', () => {
    for (const { name, locale, data } of PAGES) {
      const pages = ['ProfilePage', 'WebPage', 'CollectionPage'].flatMap((type) => ofType(data, type));
      expect(pages, name).toHaveLength(1);
      expect(pages[0].inLanguage, name).toBe(locale === 'zh-hk' ? 'zh-HK' : 'en-GB');
    }
  });
});
