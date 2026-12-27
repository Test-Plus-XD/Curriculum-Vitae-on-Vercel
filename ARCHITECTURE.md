# CV Website Architecture — In-Depth Guide

**Author**: NG Yu Ham Baldwin 吳宇涵
**Stack**: Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS 4 · next-intl · GSAP 3.15 · three.js
**Purpose**: Bilingual (EN / 繁體中文) CV and portfolio — a Dada photomontage in Soviet poster colours, printed on torn paper — with a printable CV and a plain-text edition

---

## Contents

1. [Overview](#overview)
2. [Directory structure](#directory-structure)
3. [Routing and internationalisation](#routing-and-internationalisation)
4. [Readers without a browser](#readers-without-a-browser)
5. [Data layer](#data-layer)
6. [Rendering model](#rendering-model)
7. [Animation architecture](#animation-architecture)
8. [The page's shape](#the-pages-shape)
9. [Paper, ink and cuts](#paper-ink-and-cuts)
10. [Readymades and the lead type](#readymades-and-the-lead-type)
11. [Found-object mobile](#found-object-mobile)
12. [Opening sequence](#opening-sequence)
13. [Page change](#page-change)
14. [Background stage](#background-stage)
15. [Pages](#pages)
16. [Styling and theming](#styling-and-theming)
17. [Fonts](#fonts)
18. [Print](#print)
19. [Accessibility and reduced motion](#accessibility-and-reduced-motion)
20. [Testing](#testing)
21. [Adding content](#adding-content)
22. [Deployment](#deployment)

---

## Overview

Every route is written ahead of time for both languages. Pages are **server components** that read typed data modules and render real, complete HTML; interactive and animated parts are small **client islands** that only add motion on top. Consequences:

- The site is fully readable without JavaScript (the pre-hide CSS has a 3 s failsafe, and the gate takes the class `js-fx` away after 10 s if no script has come).
- Every animated element has a meaningful final state that also prints.
- GSAP never runs on the server — it is only touched inside `useGSAP` / effects.
- The words in the HTML are the owner's words. Scrambles, cut-out letters and the lettering inside drawings are painted, so a search engine or an assistant never receives them.

---

## Directory structure

```
.
├── src/
│   ├── proxy.ts                      # Sends an address without a language to one (Next 16 "proxy", formerly middleware)
│   ├── instrumentation-client.ts     # Runs before React: sends for the 3D piece that the page opens with
│   ├── app/
│   │   ├── layout.tsx                # Pass-through root layout
│   │   ├── not-found.tsx             # Global 404 (outside a locale)
│   │   ├── globals.css               # Tokens, themes, components, reduced motion, print
│   │   ├── icon.png · robots.ts · sitemap.ts
│   │   ├── llms.txt/ · llms-full.txt/ # Index and whole English edition as plain text
│   │   ├── plain/[...path]/route.ts  # The Markdown edition; public addresses end in .md
│   │   └── [locale]/
│   │       ├── layout.tsx            # <html>/<body>, fonts, providers, background, header, footer
│   │       ├── page.tsx              # Landing poster + CV sheet + cut-up poem
│   │       ├── education/page.tsx
│   │       ├── projects/page.tsx
│   │       ├── projects/[id]/page.tsx
│   │       ├── not-found.tsx         # Localised 404
│   │       └── [...rest]/page.tsx    # Sends unknown paths to the localised 404
│   ├── components/
│   │   ├── fx/                       # Background, printing press, page shape, cursor, text and entrance effects
│   │   ├── collage/                  # Landing poster, rocking horse, printers' cuts, papers, ransom letters, poem
│   │   ├── readymade/                # Three.js objects printed as cut-outs: figure, canvas, detail, stage, print pass, works/
│   │   ├── objets/                   # Found-object mobile: figure, canvas, scene, catalogue
│   │   ├── opening/                  # Title sequence on a fresh visit
│   │   ├── transition/               # Page-change provider and link
│   │   ├── posters/ · abstracts/     # Drawn posters and animated drawings of the projects
│   │   ├── emblem/                   # The object that stands for a project, and its gesture
│   │   └── *.tsx                     # Page sections and site chrome
│   ├── fonts/                        # The site's own cuts of its faces, han.css, the two scripts that make them, licences/
│   ├── i18n/                         # routing.ts · navigation.ts · request.ts
│   ├── lib/                          # Data modules and pure helpers (+ *.test.ts); plain/ writes the Markdown edition
│   └── messages/                     # en.json · zh-hk.json
├── public/images/                    # cuts/, press/, wall/, share/, opening/, projects/<id>/, Pour Rice icons, header monogram
├── public/models/                    # One .glb per scan, a lighter copy of each in light/, room.bin, CREDITS.txt
├── scripts/                          # print_cuts.py · shrink_prints.py · paste_wall.py · outline_letters.py · bake_room.mjs · bake_prints.mjs · bake_hand.mjs · glb.mjs · pack_models.mjs · lighten_models.mjs · refine_hand.mjs
├── next.config.mjs                   # next-intl plugin, Turbopack root, redirects, rewrites for the Markdown edition
├── postcss.config.js                 # @tailwindcss/postcss
├── vitest.config.ts · vitest.setup.ts
├── CLAUDE.md                         # Project rules for AI agents
└── ARCHITECTURE.md                   # This file
```

---

## Routing and internationalisation

- `src/i18n/routing.ts` defines `locales: ['en', 'zh-hk']` and `defaultLocale: 'en'`, plus an `isLocale()` guard.
- `src/proxy.ts` runs next-intl's middleware for addresses that have no language yet, so `/` and `/projects` lead to the same page in the visitor's language. Its matcher leaves pages that carry a language, files (anything with a dot) and Next's own addresses alone. The dot in it needs two backslashes: with one, nothing but `/` matches and every other bare address answers 404 (tested in `proxy.test.ts`).
- `src/i18n/navigation.ts` exports locale-aware `Link`, `useRouter` and `usePathname` (path **without** the locale). All internal links go through `TransitionLink`, which wraps this `Link`.
- `src/i18n/request.ts` loads `messages/{locale}.json`.
- `[locale]/layout.tsx` validates the locale (`hasLocale`), calls `setRequestLocale` for static rendering, sets `<html lang="en-GB|zh-HK">` and the `locale-en|locale-zh` body class.
- Content strings live in the data modules as `{ en, zh }` pairs and are chosen with `pick(text, locale)`; interface labels come from `useTranslations` / `getTranslations`.
- Metadata: each page sets title and description per locale, plus the canonical address, `hreflang` alternates and its Markdown version (`lib/seo.ts`). `PAGE_PATHS` there is the one list of the site's pages; the sitemap, the Markdown edition and the tests all read it. The layout adds a photograph of the landing poster in the page's language, which chats and social networks print beside a link (`public/images/share/`).

---

## Readers without a browser

Search engines, crawlers and AI assistants read the site too, and most of them never run a script or look at a picture. Three things are done for them, and one is never done: **nothing is served to a program that a visitor cannot open too, and nothing on the site tells an assistant what to do or say.** Both of the owner's wishes are ordinary sentences in `lib/glance.ts`. The job he is looking for (`WISH`) stands on the landing poster, in the footer and on the CV sheet. The invitation to come and look (`INVITATION`) is only for those who have not opened the site yet: it stands in the plain-text edition, to which every page links, in `/llms.txt`, and in the description that search results and shared links show. The designed pages leave it out.

**Clean HTML.** Whatever is random or decorative is painted instead of written: noise glyphs, ransom letters, hoof beats, monograms and stamps come from `data-glyphs` through a CSS pseudo-element (`::before { content: attr(data-glyphs) }`), the newspaper's nameplate and the mobile's tag numbers are outlines (`lib/outlines.ts`, made by `scripts/outline_letters.py`), the opening is made in the browser only where it plays, and the words inside drawings are `Label`s, which only the browser draws. What a drawing shows is written beside it as one sentence.

**The plain-text edition** (`src/lib/plain/`). Every page is also written as Markdown, from the same records and message files:

| Address | What it gives |
|---|---|
| `/en.md`, `/en/projects/pourrice.md`, … | That page as Markdown (`text/markdown`), with `Content-Language` and a canonical `Link` to the designed page |
| `/en/projects` with `Accept: text/markdown` | The same Markdown at the page's own address |
| `/llms.txt` | The index, in the format proposed at llmstxt.org |
| `/llms-full.txt` | The whole English edition in one file |

`next.config.mjs` rewrites both kinds of request to `app/plain/[...path]/route.ts` before the file system is asked; `/plain/…` itself redirects to the `.md` address, so there is only one. `voice.ts` holds what differs between the languages (labels, punctuation), `markdown.ts` is a small writer that escapes text and never leaves an empty heading, and `cv.ts`, `education.ts`, `projects.ts` and `llms.ts` compose the pages. Each designed page announces its Markdown with `<link rel="alternate" type="text/markdown">` and a visible link in the footer.

**Structured data** (`lib/structured-data.ts`, printed by `StructuredData`). One JSON-LD graph per page: `ProfilePage` and `Person` on the CV, the diploma and its courses on Education, an item list on Projects, and `SoftwareSourceCode` or `CreativeWork` with its `VideoObject`s on a case study, all with breadcrumbs. Identifiers are the same on every page and in both languages, so the person and each project stay one thing. It repeats only what the page shows; the birth date, the telephone number and private links are left out (tested).

**The still edition.** The gate in `<head>` (`opening/gate.ts`) marks automated browsers, crawlers and assistants `html[data-still]`. `lib/gsap.ts` then treats motion as reduced and the style sheet stops its loops, so such a visitor receives the finished page at once. The words are the same for everybody. Nothing in this edition may wait for a scroll, because a machine does not scroll: the sections (`Scatter`), the newspaper and the semesters return early on `STILL_EDITION`, so that a picture of the whole page shows every word (tested).

---

## Data layer

| Module | Contents |
|---|---|
| `profile.ts` | Name, title, descriptor, location, summary, contacts (screen label, Chinese label where it differs, print form), `getAge(now)` evaluated in Hong Kong time |
| `education.ts` | Programme facts, four semesters, 19 courses (bilingual names, final-semester grades and credits), `getCourse()` |
| `cv.ts` | Skill groups, experience, languages, IELTS, achievements |
| `projects.ts` | 15 projects (categories, bilingual copy, courses, tech, repos, live link, highlights, platforms, milestones, videos), `FEATURED_IDS`, `buildTimeline()` (newest first), `videosNewestFirst()`, `paginateEdition()` |
| `casefile.ts` · `casefiles/` | The measured evidence of a project: role, facts, contributions, flow, dispatches, exhibits. The source stays in the repositories; the dispatches say in words what is worth knowing about it |
| `glance.ts` | The job he is looking for, the invitation, the site's counts and the strongest facts, computed from the other records |
| `collage.ts` | Seeded generators: `rng`, `hashSeed`, `shuffled`, `tornClipPath()`, `tornSlab()`, `rippedHalves()`, `ransomGlyphs()` (neighbouring letters never share a paper), `cutUp()` |
| `shapes.ts` · `press.ts` · `tower.ts` · `ring.ts` · `titleFit.ts` | Pure geometry: the page's shape, the printing press in the right margin, the tower of courses, letters on a ring, how large a title fits |
| `signs.ts` | The sign in the left margin: its words (the page's name in the other language) and how it hangs |
| `cuts.ts` · `emblems.ts` · `outlines.ts` | The printers' cuts and their sizes; the object that stands for each project, with its place and outline; lettering turned into paths |
| `youtube.ts` | `parseYouTube()` (youtu.be, Shorts, watch, embed), stills in every width a screen may ask for, privacy-enhanced embed URLs |
| `i18n-text.ts` | `Bilingual` type, `bi()`, `pick()`, `formatDate()`, `formatMonth()`, `forDropCap()` |
| `text-fx.ts` | Pure text-effect helpers: segmentation, seeded PRNG, displacements, glitch glyph pools |

Every page and the Markdown edition export `revalidate = 86400`, so the displayed age, the newspaper's date and the year in the footer stay current without a redeploy.

---

## Rendering model

```
[locale]/layout.tsx (server)
└── NextIntlClientProvider
    └── ThemeProvider (next-themes, client)
        └── TransitionProvider (client: page cover + navigate())
            ├── CollageDefs (shared SVG filters, aria-hidden)
            ├── BackgroundStage (client, fixed, aria-hidden)
            ├── Header (client)
            ├── <main> page (server) ── client islands: DadaTypography, Scatter, Counter, SemesterTrack, …
            ├── Footer (server, with FooterName as a client island)
            ├── OpeningSequence (client, only while it plays)
            └── CursorReticle (client)
```

`<html>` is rendered with `className="js-fx …"` and `data-cover="off"`, so the pre-hide applies from the first byte; a `<noscript><style>` block un-hides everything when JavaScript is off. The only inline script is the gate (see *Opening sequence*), which may mark the visit still or switch `data-cover` on before the first paint.

---

## Animation architecture

### One registration point
`src/lib/gsap.ts` imports GSAP and every plugin, registers them once (`useGSAP`, ScrollTrigger, Flip, DrawSVGPlugin, CustomEase, MotionPathPlugin, Draggable, InertiaPlugin), creates the custom eases `soviet`, `rewind` and `whip`, and exports the media-query constants `FULL_MOTION`, `REDUCED_MOTION`, `FINE_POINTER` and `prefersReducedMotion()`. For a visit marked `data-still` the first constant never matches and the second always does. `removeDraggable()` takes a `Draggable` away together with GSAP's record of its velocity, which would otherwise hold on to the element. Components import from here only.

### Component pattern
```tsx
useGSAP(() => {
  const mm = gsap.matchMedia();
  mm.add(FULL_MOTION, (ctx, contextSafe) => {
    gsap.set(items, { opacity: 0, x: 32, y: 32 });   // initial state, before paint
    markReady(root);                                   // stop the CSS pre-hide
    return playOnReveal(contextSafe, () => {           // wait for the page cover
      ScrollTrigger.batch(items, { once: true, onEnter: (b) => gsap.to(b, { opacity: 1, x: 0, y: 0 }) });
    });
  });
}, { scope: rootRef });
```

Rules this pattern encodes:

1. **Scope everything** to a ref so selectors never leak outside the component; `useGSAP` reverts animations and ScrollTriggers on unmount.
2. **Branch on media queries with `gsap.matchMedia()`**; it reverts and re-runs handlers when the user's motion or pointer preference changes.
3. **Use the matchMedia handler's own `contextSafe`** (its second argument) for anything created later. Calling `useGSAP`'s `contextSafe` from inside a matchMedia handler makes the two contexts contain each other, and reverting them recurses until the stack overflows.
4. **Gate entrances on the cover** with `playOnReveal`, so nothing plays hidden behind a page change. Heavy work waits for `onPageSettled`: revealed, *and* neither an opening nor the two halves of the torn wall still in the window. A 3D canvas may also be built behind the closed wall (`whenFree`), where nothing moves and nobody sees the page.
5. **Keep contexts apart**: GSAP runs tween and ScrollTrigger callbacks inside their creating context, so anything that triggers other components' GSAP code (dispatching the reveal event, `ScrollTrigger.refresh()`, kicking the rocking horse) is deferred to a fresh task or sent as an event.
6. **Pre-hide without flashing**: `[data-fx-hide]` elements are invisible under `html.js-fx` until `markReady()` adds `.fx-ready`; a 3 s CSS animation reveals them if hydration never happens.
7. **Let GSAP own transforms** on elements it moves (no competing CSS `transform`; hover lifts use `translate` and `rotate`), and only DrawSVG solid strokes. GSAP takes the CSS `translate`, `rotate` and `scale` of whatever it moves into its own transform and switches them off, so an element that keeps a tilt from the style sheet is moved through a custom property instead.

### Gliding
Between some views there is nothing to read: the letters fly off the poster before the CV arrives, the results leave while the courses come in. A visitor who stops there is taken to the next view, or back to the last one. `lib/passages.ts` decides where to: always on in the direction of travel, never back against it, and nobody is moved who has only just left a view and can still read it (`leave`, `back`). `useGlide` (`fx/useGlide.ts`) watches the scroll. After 0.16 s of standstill it asks the component for its passages, measured afresh, and moves the page itself, taking time in proportion to the distance. GSAP's own `snap` was not used because it nearly always takes its longest duration, and because it cannot tell a wheel from a dragged scroll bar. Only a wheel, a touch or a scrolling key starts a glide, and any of them, or a press, ends one; a dragged scroll bar, a restored position, a link to a place on the page and a page that is zoomed in are left alone.

| Page | Passages |
|---|---|
| `/` | Poster → CV (the whole scroll scene; the CV plate uses the same movement) |
| `/education` | Title → results → semesters, and from field to field while they travel sideways |
| `/projects` | Title → newspaper |

### Effect inventory
| Component | Technique |
|---|---|
| `DadaTypography` | Text segmented into nowrap word groups, fixed-width spaces and breakable CJK glyphs; each glyph is a transform target. Seeded Park–Miller PRNG, first paint clamped to ±2 px, alignment scheduled with two rAFs and a 10 ms failsafe, hover re-scatters with a fresh seed (×1.8), springs approximated with `back.out` eases and per-glyph stagger; optional misregistration. Plain text until mounted. |
| `GlitchText` · `Scramble` | rAF loop resolving one character per `max(4, speed)` ms; unresolved characters are drawn from Cyrillic and symbol pools (English) or Bauhaus glyphs only (Chinese) in an overlay painted from `data-glyphs`, while the real text keeps the layout and never changes. Each noise glyph holds for `GLITCH_GLYPH_HOLD_MS` (110 ms ± 30 %). `Scramble` is the load-in without hover replay; it is kept for the hero lines and the navigation. |
| `RevealHeading` | A heavy bar drawn across, and the title rising from behind it (`clip-path`; the title is never split). |
| `CaseEmblem` | The project's object is thrown in from the edge of the window when it is first scrolled to, and then does the one thing it is for; a mouse makes it do so again. See *Emblems*. |
| `Scatter` | `ScrollTrigger.batch` entrances: `scatter` (+32 px diagonal and slight rotation), `collage` (+48 px), `rise`; fade-only for reduced motion. |
| `Counter` | Tweens a number on scroll; formats with thousands separators; restores the server value before printing. |
| `Magnetic` | `gsap.quickTo` for pointer-driven translation; elastic release. |
| `CursorReticle` | quickSetter dot (no lag: it is the hotspot) and a quickTo ring that rotates 45° and widens over interactive elements; a left press prints the page in negative under it (`backdrop-filter`), breathing while held. Disc, ripple and sights are flat shapes with sharp edges, because a gradient in a mask holds a browser up the first time. Its colours answer to the ground: a dark ring in a red glow on paper, a pale one that glows orange on dark and on red (`data-pale`). What the ground is, the colour of the text there tells, because text always stands out from what is behind it; only the page's shape is asked for itself (`isPointInFill`). A coarse pointer, reduced motion and forced colours keep the system pointer. |
| `RockingHorse` | A damped spring turned about the centre of its rockers' own circle, so it rolls as a wheel would; whenever it tips past 2.4° the end that lands prints a "da". It listens for `horse:kick`. |
| `CourseTower` | Nineteen squares fall one after another, each landing askew and knocked square by its own weight; the page's shape shrinks and becomes the capstone. |
| `Seesaw` | The title of Projects and Education lies on a red beam and outweighs the readymade at its other end. The word lies there alone until the object is alive (`piece:arrive`). That falls out of the sky onto its end of the beam and flings the word up; then the word drops, the beam slams back and flings the object into the air (`piece:throw`), where it puts itself together. How high the word may leap, `lib/seesaw.ts` works out from what is written above it; where there is no room it stays on the beam and presses. Everything is measured in the seesaw's own width (`cqw`). |
| `SemesterTrack` | Pinned section; the track tweens `x` with `ease: 'none'` scrubbed to scroll; numerals run slower than their fields and panel entrances use `containerAnimation`; a row of squares along the foot shows progress. Same media query in CSS and JS. On a computer a ticket is sized from `--name`, the size of its course's name, which follows the window's width and height, so that three rows of headlines always fit. |
| `ProjectsGazette` · `gazetteHand` | Page turn: before the React state change the current page is cloned (inert, no ids) into a leaf with a newsprint back; after it, one timeline swings the leaf over the left spine (`rotationY` 0 → -180, a slight bow, a shade on the leaf and a cast shadow on the new page) — or, backwards, the earlier page swings in from -90° over a copy of the old one. The dog-eared corner carries a `Draggable` (on a detached proxy, so it survives re-renders) that drives the same leaf by hand; released past 40 % (or flicked left) it completes, otherwise it falls back. A halftone hand is posed on the leaf's free edge frame by frame, in the turn's own 2600 px perspective. A turn in flight is finished before the next; completion removes the copies and refreshes ScrollTrigger on the next frame. |
| `EditionIndex` | The tagline, its leader and the page number are one unbreakable line, which goes under the title whole where it does not fit beside it. From 1200 px a stage stands beside the list, and the line under the pointer or the keyboard focus throws its emblem onto it. The picture is fetched only after the pointer has rested for a moment, and is shown once it has been decoded; a visitor who has moved on in the meantime gets the newer one. |
| `InlineVideo` | The thumbnail is a link to YouTube; a plain click opens the player instead. Manual FLIP from the thumbnail's rectangle to the player frame; the iframe loads after landing. Everything behind an open player is `inert`, because keys typed in the frame of another site never reach a focus trap; Escape, scroll lock, focus return. |
| `CutUpPoem` | Scissors run through the profile, whose words drop out in slips; "shake the bag" rearranges them with Flip, "restore" sorts them back. The slips are painted, because the profile already stands on the sheet above; a new arrangement is announced in a polite live region. |
| `FooterName` | BALDWIN from edge to edge, the A a ladder and the I a hand that points up and goes there. |
| `AbstractStage` | Owns what every animated drawing needs: the wait for the page's reveal, playing only while on screen, the pause button, and the paper veil that dissolves each loop into the next. |
| `OrbitDiagram` | Bodies placed on two elliptical orbits each frame with depth scaling, links re-drawn to the nearest service, packets travelling along links; paused off-screen. |
| `SheetIntro` | The CV sheet unrolls with `clip-path`, registration marks pop and the header settles. |

---

## The page's shape

One shape of red paper belongs to each page: the CV's wedge (Lissitzky), Education's square (Malevich), the circle of Projects (the wheel, the reel), the line of a case study, and the hole of the 404. It is the site's one large gesture and changes into the next page's shape.

**Cues.** A page names its shape with `data-shape="square"` on a section, may mark the object it stands behind with `data-shape-anchor`, the words it must keep off with `data-shape-clear`, and a pinned scene with `data-shape-pin`. Sections are read in order: the shape holds the first one's pose and moves to the next as that section scrolls in.

| Page | Cues |
|---|---|
| CV | `wedge` (pinned landing poster), with a wake that opens the wall of old papers |
| Education | `square` behind the statue → `capstone` of the tower |
| Projects | `circle` behind the wheel → `wheel` rolling down the newspaper's edge → `sun` behind the hanging objects |
| Case study | `bar` behind the photograph, stopped short of the words → `thread` in the margin, as long as one has read |
| 404 | `hole`, which also cuts the window through which the stars are seen |

**Geometry** (`lib/shapes.ts`, pure and tested). Every outline, whatever its corners, is sampled to 96 points, so any shape can melt into any other point by point (`mixOutlines`); `bestTurn` pairs the points so that they do not cross. It is torn only when drawn: `tearOutline` adds a seeded ragged edge, and a second tear leaning outwards is the paper's white core. Each pose in `POSES` is sized from the object it stands behind and is deliberately larger than its place, so the window crops it. Tests hold it to the design rule: it stays a small accent beside the newspaper, the hanging objects and a case study, and has left the window once the wedge has passed.

**Drawing** (`components/fx/PageShape.tsx`). Cues are measured in page coordinates, at the place where their object will come to rest (its entrance transforms are taken off). The shape follows the scroll with a light lag on `gsap.ticker` and is redrawn only when something has moved: a page at rest costs nothing. Under reduced motion the first pose is printed on the page and scrolls away with it; it then ends at the foot of its own section (`floor`), because nothing would carry it off before the next one is read.

---

## Paper, ink and cuts

Everything lives in `src/components/collage/` and draws its randomness from the seeded generators in `lib/collage.ts`, so server and client render identical scraps.

| Component | Technique |
|---|---|
| `CollageHero` | The landing poster, screen only and pinned. The name in two halves of ransom letters, fitted to the window by each strip's measured width and by the height that the title, the notice and the plates leave them; the wedge splits them at the entrance and throws them out when it is driven through by the scroll, while a giant hand comes down and points at the CV. Scraps are `Draggable` with inertia on fine pointers. |
| `RansomText` | `ransomGlyphs()` gives each letter its own paper, face and tilt. The words are in the page once as readable text; the cut-outs are painted. `lib/name.ts` says how the owner’s name is cut into strips and which letters lead: the family name is always the largest. |
| `Cut` | One printer's cut from `lib/cuts.ts`: a museum engraving or a site model, cut out and printed as two-colour halftone by `scripts/print_cuts.py` at twice its size, so the dots stay sharp. It is decoration and hidden from assistive technology: whatever it stands for is always written beside it. |
| `RockingHorse` · `LeadType` · `HongKong` | The horse with a bus ticket in its teeth; the piece of lead type that prints 字 where it is clicked; the bus ticket and the two minibus plates, a red express to the projects and a white one to the CV, drawn without any operator's name, logo or livery. |
| `Paper` | `Tape`, `Torn` (a `tornClipPath()` polygon and paper shadow), `Rip` (the torn upper edge of a sheet that lies over what comes before it), `Seal` (a vermilion 白文 name chop), `LabelTape` (embossed Dymo strip). |
| `Stamp` | Ring text placed letter by letter from measured widths (`lib/ring.ts`), a centre numeral, rubber-stamp ink. |
| `CollageDefs` | The two SVG filters of that ink: `fx-ink` and `fx-ink-soft`. |

**Torn joints.** Fields of paper that meet (the semesters, the fact sheet, the neighbouring stories, the footer) overlap, and the upper one is cut by two polygons a few pixels apart: the field, and the white core that shows beside it. The polygons are custom properties in `globals.css` (`--rip-across`, `--rip-down` and their `-core` pairs), leaned by `--slant`.

**Emblems.** Every project has one object that stands for it (`lib/emblems.ts`): a spoon for Pour Rice, a knight for the chess game, a blindfolded bust for computer ethics. It is as large as a poster and hangs over the edge of the window, and from 720 px the story runs round it: the print script prints each outline as a polygon, which becomes the float's `shape-outside`, so the lines are set before the picture has arrived and never move. On a phone it lies above the story. `Emblem` is the picture alone, `CaseEmblem` its entrance in a case study, and `gestures.ts` holds one gesture per object, typed so that an emblem without one does not compile. An emblem may be put together from parts on sheets of one size, as the scissors are, so that the parts can move against each other.

**The wall of old papers** (`public/images/wall/`, pasted up by `scripts/paste_wall.py` from the site's own prints and the summaries in its records) lies behind the CV, faded so that the sheet on it is the only thing to read, and covers the window at a page change.

Paper surfaces (course tickets, clippings, milestone notes) are cream by day and have the grey of the newspaper at night. They re-scope the text tokens, with deeper inks at night, so that their contents stay readable in both themes.

---

## Readymades and the lead type

Dada objects rendered live with Three.js and printed as photomontage cut-outs: Raoul Hausmann's *Der Geist unserer Zeit* (1920) on `/education`, Marcel Duchamp's *Bicycle Wheel* (1913) on `/projects`, Man Ray's *Cadeau* (1921) on the 404, and a piece of Hong Kong lead type on the landing poster. Real objects come from CC0 scans (Poly Haven, credited in `public/models/CREDITS.txt`); the rest is built from primitives.

**Arrival.** A piece is to move as soon as possible, so nothing waits for something that it does not need, and nobody is shown a picture that is then exchanged for another one.

- *Sending for it* (`ahead.ts`). The code of the canvas, the room and the packed scans travel together. For the page of a fresh visit `src/instrumentation-client.ts` sends for them before React starts; for the next page `TransitionLink` does as soon as the pointer or the focus reaches a link. Every file is fetched once and kept for the visit.
- *Mounting it* (`useLive.ts`). The canvas is mounted in the first moment that disturbs nobody (`whenFree`): at once behind the wall of a page change, and otherwise as soon as three frames in a row have come in time, because a new WebGL context has to wait for everything that the graphics card still has to draw, and the page stands still with it. The hook holds the loaded component itself: `next/dynamic` puts it behind a Suspense boundary, and React holds back what arrives there for 0.3 s. A figure farther down the page is sent for one and a half windows before it comes into view.
- *Its entrance.* The place stays empty until the piece is ready. Then the figure sends `piece:arrive`, and the piece plays its `intro`; one on a seesaw waits until that throws it (`piece:throw`). The states are `waiting`, `loading`, `late`, `ready` and `failed`, and the style sheet hides the print in the first two and in the fourth.

**The print** (`public/images/press/`) is for whoever cannot have the piece: under reduced motion, for machines, without JavaScript or WebGL, or when a file cannot be fetched. It also stands in once a place has been empty for 8 s after the page settled. A piece that comes later still begins in the pose of the print and lies exactly on it, because both are scaled by the height of the stage, and then greets with an action of its own. Under reduced motion nothing is fetched, except the lead type on a click, whose impression is a thing and not a movement. The museum label is one line that opens to tell the story, with the piece's own action beside it.

**Detail** (`detail.ts`). The visitor's screen decides how much is drawn. A sharp one, with at least 1400 device pixels along its short side (1440p and 4K monitors, Retina laptops), gets the full scans. Any other, and whoever saves data or has less than 4 GB of memory, gets the copies in `public/models/light/`, which have about a third of the triangles. A stage is drawn with as many pixels as the screen shows, up to three to the CSS pixel, within a budget of 4 million for a computer and 1.3 million for a touch screen.

**Stage** (`stage.ts`). Transparent canvas, hemisphere + key + rim lights and the faint reflection of a soft room, so metals read as metal. `dispose()` walks the scene and frees every geometry, material and texture, then the print pass and the renderer. `release.ts` gives the graphics memory back at once, but only when the canvas has left the page: a context that is lost on purpose cannot be used again by an effect that runs twice in development. It asks a moment after the clean-up, because React takes the canvas away only then.

**Print pass** (`print.ts`). A shadow and a dark colour look the same in a finished picture, and only one of them is to be printed as a shadow. So the materials of the scene do not hand over their colours. They write what a printer has to know, which `plates()` works out in their own shader: the tone (ACES curve and gamma), how much of it is red, and how much light falls on the surface whatever its colour is. The scene renders into a 4× MSAA render target (whose depth values are never resolved: nobody reads them, and that alone took a small graphics card nearly half of every frame); a full-screen triangle then draws the print from it:

1. **Tone** — per-work black and white points and a mid-tone gamma.
2. **Two plates** — even black ink for the tones, and even red where the subject is red: where red exceeds the stronger of green and blue by a large share of itself, so that a red thing stays red in its own shadow, while wood and brass print black. In the light the dots are a soft swell in the middle tones (45°, 3.8 px); pale parts and solid black have none, so that lettering stays easy to read. **In the shade** the tone breaks up into crisp dots, a quarter larger and as big as the patch is dark, on a paler ground: little light falls there, nothing pale stands within a dot's reach (which tells a shadow from dark lettering on a pale ground), and the ink is not solid yet.
3. **Cut-out** — the coverage is dilated by up to ~7 CSS px (24 taps), the radius wandering with value noise, giving a paper margin with a hand-cut edge; the same dilation, offset, becomes a red shadow plate of softly edged dots.
4. **Shadows on a sheet** — with the option `sheet` (the opening), a plane that takes the lamp’s shadows writes only how much light it misses, and the pass prints that in crisp dots of black ink. Such a stage fills the window, so the pass first asks a coarse copy of the scene whether anything is near.
5. Output is premultiplied straight to the canvas; paper, ink and red are fixed sRGB values, so the cut-out stays paper in dark mode too.

**Works** (`works/*.ts`) share one shape (`works/types.ts`): an async build that loads assets and assembles the scene (in its finished state), returning a factory that — inside the figure's `gsap.context` — makes:

- `intro`, a paused timeline of `from` tweens with labels in which the piece makes its entrance and is put together, so reverting the context always leaves it assembled, and a piece that takes over from its print simply jumps to `progress(1)`;
- `update(time, dt)` for idle motion (sway, a ticking second hand, the free-wheeling spin), `look(x, y)` for mouse/pen, `scroll(progress, velocity)` from a ScrollTrigger on the figure, `drag(dx)` (Duchamp, via a `Draggable` proxy whose `onClick` still acts), `act()`, and `greet()` where a piece should take over from its print more quietly than it acts (the wheel);
- actions replay parts of the intro with `tweenTo(label)` then `play(label)`: the head's instruments are knocked off and refitted, the tacks pulled and hammered again; the wheel gets a spin; the lead type is struck and sends `type:press`, and the poster leaves its character on the paper.

Models stay in their own units (metres) inside a scaled `body` group, nested in an entrance group (`rig`) and an idle/pointer group (`turn`), so the three kinds of motion never fight over one transform.

**Starting without a standstill.** The page used to stand still whenever a 3D object began, and a piece used to wait for its shaders. Three things are taken care of, all before the first frame, which is what `stage.prepare()` waits for:

- *The reflection.* three.js can draw its `RoomEnvironment` and filter it for rough metal in the browser, but the graphics driver needs more than a second to prepare those shaders. So `scripts/bake_room.mjs` has done it once, and `room.ts` turns the 21 kB result (`public/models/room.bin`: six faces of 64 to 8 pixels, three logarithmic bytes to a pixel) into a cube texture that the renderer takes for its own. If the file or the browser's `DecompressionStream` is missing, the baked print stays.
- *One program for everything.* A driver takes about half a second for each program, and three.js writes a new one for every mixture of maps, sides and lights, and even for another name. The browser keeps finished programs, but knows them only by their text. So `conform()` brings every material into one form, with pictures of a single point for the maps that it lacks. The first piece of a visit builds that one program, and all others use it, on whichever page they are. It does not depend on the models, so the stage has it built (`print.begin`) from a sample cube while they are still on their way.
- *The pictures of the scans* go to the graphics card a few at a time, 6 ms in a frame.

**Cost.** The loop runs on `gsap.ticker` only while the figure intersects the viewport (and neither in hidden tabs nor while a page change covers the window), capped at 30 fps on touch devices. Shader-compile logging is off in production.

**Adding a model.** Download the 1k glTF from Poly Haven into a folder outside the repository, shrink its textures to 512 px (the bust, which fills its stage, keeps 1024) and remove the maps that the print does not need. `scripts/pack_models.mjs` packs it into `public/models/<name>.glb` and leaves out glass and coats, which would cost another program or render pass; `scripts/lighten_models.mjs` then makes the lighter copy. List it in `ahead.ts` with the piece that needs it, and credit it in `CREDITS.txt`; `data.test.ts` checks that every file exists, that the copy has the same parts and the same size, and that each model is credited. Then bake its print with `scripts/bake_prints.mjs`, and bake again after any change to a piece, its lights or the print pass.

---

## Found-object mobile

Four everyday objects — a cross-pein hammer, a wooden spoon, a vintage stapler and a vintage telephone wall clock — hung from a wire drawn on the page and printed through the same pass. It closes `/projects`, in front of the page's red sun.

**Loading.** `ObjetsFigure` draws the SVG wire, strings, clamps, tape ends and "№ 1…4" tags, the `RIEN / NI UTILE NI NEUF` stamp and a label that opens on request. The live ones arrive by the same rules as the readymades: until `ObjetsCanvas` has them ready the wire is empty, and a baked print of all four, one for the wide stage and one for phones, hangs there only for whoever cannot have them. The canvas and the rig are `aria-hidden`; the label is real text.

**Catalogue** (`objects.ts`). One entry per object: model name, catalogue size (the longest side in world units), the `turn` applied before the object is measured, the `face` from which one knows it at once, and the `loose` parts of a scan that are left out. `FOUND_OBJECTS` order is the left-to-right order and indexes the layout arrays.

**Scene** (`scene.ts`). `buildObjets(stage)` loads the four scans through the readymade asset loader, then hangs each one:

1. Apply the catalogue turn first, so the measured top is the point the string will hold.
2. `measure()` gives the bounding box and centre; the object is scaled so its longest side matches the catalogue size times the spot's scale.
3. Three nested groups keep the motions apart: `hang` (the string's pivot, swinging like a pendulum) → `spin` (the turn about the string) → `body` (scale and offset) → the scanned object.

Two hand-tuned compositions, `WIDE` and `NARROW` (stages under 640 px, with longer strings and larger prints), place the objects at staggered heights and depths. The 32° camera is framed from the measured stage box (distance and focus height), so any aspect ratio fits; `layout()` re-frames it on a resize, a rotation or a browser zoom, and re-hangs the mobile when the composition changes. Models load with `Promise.allSettled`: one missing asset is skipped and the rest still hang, while fewer than two is treated as a failure.

**Strings and anchors.** The 3D prints and the SVG wire are two renderers over one composition. `rig.ts` lays out the wire, strings, clamps, tape ends and tags from the four points where the strings end. For the baked print these are noted (`BAKED_ENDS`; `bake_prints.mjs` tells them); after that `anchor(index, out)` projects each hanging point through the camera to CSS pixels on every frame, so the strings stay tied through the swinging and the sway of the camera.

**Motion and lifecycle.** Each object turns a little to either side of its known face and swings like a pendulum. `gust()`, once on arrival and at every tap or click, sets off two damped springs in each: the swing (stiffness 28, damping 3.4) and the twist of its string (2.2 and 0.9), which twirls it round and brings its known side back. An `IntersectionObserver` stops the frame callback while the figure is off-screen; coarse pointers cap the loop at about 30 fps, and pointer parallax listens to mouse and pen only. Under reduced motion the baked print stays.

**Print options.** These prints are smaller than the big pieces, so their paper margin is narrower (`margin` 5) and their shadow plate closer and thinner (`[6, 8]`, 0.38 strength).

---

## Opening sequence

A title sequence of five seconds on a fresh visit. It begins as flat as a print and becomes solid: ink turns into steel, a lamp goes on, and from then on everything throws a real shadow on creased paper.

- **When it plays** — `gate.ts` is the one inline script in `<head>`. Before the first paint it marks automated browsers, crawlers and assistants `data-still` (see *Readers without a browser*) and sets `html[data-opening="on"]` and `data-cover="on"` only for a reload, or a navigation from outside the site (empty or cross-origin referrer); language switches, back/forward and links opened from the site skip it, and it never plays under `prefers-reduced-motion`. `?intro=1` forces it, `?intro=0` skips it, and `?intro=1&word=2` asks for the second saying; in development `?intro=1&at=2.5` holds it at a moment and `window.__opening` exposes the timeline and the set. The gate's decision table is tested (`gate.test.ts`).
- **Beats** (`labels.ts`, seconds): `alphabet` 0.04 circle, line, triangle and square from cut to cut · `poster` 0.62 a flat poster with the name · `strike` 0.76 the pen sets out · `build` 1 its blow lights the lamp and makes the instrument solid · `turn` 1.14 the sheet tips back · `scatter` 1.84 the name tears loose · `whip` 1.96 the camera whips along a black slab to `head` 2.22, Hausmann's head with the CGPA on its forehead and a giant word before its mouth · `leave` 2.62 on to Kwun Tong, where Sputnik sits in the sun like a stopper · `hand` 2.84 a hand rises and closes round it · `pull` 3.24 it tears Sputnik out of the paper, turns round to show it, and the found objects tumble out of the hole after it · `launch` 3.92 it lets go · `reveal` 4.02 the cover lifts (`fx:reveal`) while the ribbon is still a thin streak, so the page does its entrance set-up off-camera · `window` 4.42 the ribbon opens a window onto the live page, and the camera pushes into it · `end` 5.
- **Layout** (`layout.ts`, pure and tested) — the picture is composed for the window that it plays in, never cropped to it. The shorter side has 900 units (`--u` in CSS). The poster, the slab and the collage lie on one strip, along which the camera travels: sideways in a wide window, downwards in an upright one. The paper (CSS transforms) and the solid things (three.js) are looked at by the same camera, so `transformFor()` and the set's `lookAt()` have to agree.
- **Paper** (`OpeningStage.tsx`, `art.ts`) — SVG and HTML in flat ink. Every shape of the poster has a clean outline for the first second and a torn one for afterwards (`data-depth="flat|deep"`). `TOWN` is Kwun Tong seen from its shore: Lion Rock, factory blocks, the viaduct with its train, the bales of the promenade. `holeArt()` is the hole that Sputnik leaves.
- **Solid things** (`set.ts`) — one stage as large as the window, printed by the readymade pass with its option `sheet`: a sheet of paper that shows nothing but the lamp's shadows. The set only looks at the time and at who has arrived, so it can be held at any moment. `solids.ts` builds steel, lacquer, the pen nib, Sputnik and the sleeve from numbers; the head is `mechanicalHead()` of the readymade; `things.ts` lists the scans. A sharp screen gets the full scans and rounder shapes, any other the lighter copies, and whoever saves data the hand alone.
- **The hand** (`hand.ts`) — the WebXR "generic hand" (MIT, credited in `CREDITS.txt`). Its 25 joints are siblings in the file, so they are joined to fingers first. Two poses, `GRIP` and `OPEN`; the angles of the grip were calculated so that the pads of three fingers touch the ball. The skin is moved on the processor, because a skin that follows a skeleton on the graphics card needs a shader program of its own. `scripts/refine_hand.mjs` rounds the model and stores how open to the light each corner is while the hand is closed, which gives the folds their shade; run it again after a change to the pose.
- **What the head says** (`sayings.ts`) — chance draws one of five words for each visit, never the same twice running: МЕРЦ, ДАДА, ПУСК, and КОД or ABCD in English, 開工 or 達達 in Chinese. The word stands before the mouth, where Raoul Hausmann had the letters ABCD in his self-portrait, and again on the sign beside the sun. The timeline measures it and sets it as large as it may be without covering the eyes.
- **Lettering** — none of it is ever text in the page: it is painted from `data-glyphs`, and the stage itself is made in the browser only where the sequence plays. The HTML holds nothing but a sheet with the first shape (`.op-first`), so that a visitor with a slow line looks at a poster at once.
- **Loading** — `instrumentation-client.ts` sends for the set before React starts (`ahead.ts`), and for the page's own 3D piece after that. Nothing solid is needed in the first second. If the set is late, the finished poster waits for it up to 0.9 s, and then paper plays the parts: the flat instrument stays, and baked prints stand in for the head (`public/images/press/hausmann.webp`) and the hand (`public/images/opening/hand.webp`, made by `scripts/bake_hand.mjs`). Without WebGL the whole sequence plays like that. Whoever has waited seven seconds for the page's scripts gets the page and no opening (`callOff`), because soon after that the style sheet gives the page back by itself, and nobody should lose it again.
- **Pace** — until the name has been read, a frame that comes late puts the timeline off (`keepPace`), because a slow phone loses whole seconds while the page is being set up and would otherwise leap over the name. After that it leaps.
- **Ribbon window** (`ribbon.ts`, pure and tested) — the overlay's `clip-path: path(evenodd, viewport + hole)` is rewritten every frame from a sampled flight path with width, twist and per-sample tears; the rims are SVG quads. For the reveal the streamer is scaled about a point inside it while that point is carried to the screen centre, which never folds the outline, so even-odd stays correct until the window covers the screen.
- **Rules** — everything lives in one GSAP context in `OpeningSequence.tsx`; the reveal is dispatched from `setTimeout(…, 0)`; Strict Mode's revert/re-run is handled by a run counter. Any key, click, tap, wheel or touch scroll skips it (fade out, cover lifted), and a button at the upper left says so; so does a window that changes its size, because the picture was composed for it. A background tab starts it when first looked at. JS removes the CSS failsafe (8.5 s) once it runs and keeps its own. While it plays, `TransitionProvider` leaves the cover on.
- **A smooth hand-over** — the pictures of the page that are on screen are decoded during the collage. The last frame only hides the overlay and unlocks the scroll; freeing the graphics card and unmounting wait for idle, then `fx:opening-end` is sent. Heavy page work uses `onPageSettled()`.
- **Copy** — the `opening` namespace (`skip`, `caption`, `slugTop`, `slugBottom`, `strip`). Styles are the `opening sequence` block in `globals.css` (screen only; hidden under reduced motion and in print).

---

## Page change

`TransitionProvider` renders a fixed cover and exposes `navigate(href, { label, locale })`. The cover is a wall of old posters that opens in the page's own shape and is then ripped in two. It tracks a phase — `idle → covering → waiting → revealing → idle`:

1. **covering** — `navigate` sets `<html data-cover="on">`. A red band grows across the window from the shape that is on screen (or from the point that was clicked, if the shape cannot be seen), and the wall opens hard behind it in the same shape, so the red leads and never fills the window. The destination's name is thrown onto it in cut-out letters. Further clicks in this phase only change the destination (the latest click wins).
2. **waiting** — when the wall is open (or after a 0.9 s timer, so stalled animation frames can never block navigation) it is swapped for its two halves, which look exactly like it until they move, `router.push()` is called and a 1.5 s reveal failsafe is armed.
3. **revealing** — when `usePathname()` (from `next/navigation`) changes, the next frame calls `ScrollTrigger.refresh()`, because the header, the reading rule and the closing name outlive every page change and would otherwise go on by the length of the page before (Back and Forward are measured the same way, without a wall). The frame after sets `data-cover="leaving"` and dispatches `fx:reveal` from a fresh task. The new page sets up its entrances in that task, so the rip starts two frames later instead of losing its beginning: the halves are pulled apart along `rippedHalves()`, and every letter leaves with the half it was stuck to. At the end come `data-cover="off"` and `fx:uncovered`, for which heavy work has waited.
4. `playOnReveal()` in each component runs its entrance at that moment, and the old page's shape melts into the new one's.

**Rehearsal.** The first time a browser draws the wall it has to fetch and prepare its picture and the letters' faces, which would show as a pause. So once the settled page is idle, and any 3D piece at its top has made its entrance, `rehearse()` decodes the picture and draws the band, the halves and a few letters once, too faint to see.

The cover's tweens are created outside any GSAP context on purpose: GSAP runs a tween's callbacks inside the context that created it, so dispatching the reveal from a context-bound tween would execute every page component's entrance inside the cover's context and tie the contexts together. They are killed on unmount instead.

**Language switches** use the same cover, then `window.location.assign()` the translated URL (`getPathname({ href, locale })`). The `[locale]` layout owns `<html>`, `<head>` and the fonts, so a client-side remount would re-render inline scripts and drop the `js-fx` class; a full load is cleaner and keeps every page statically served. If the visitor stops the browser, the page is uncovered again after seven seconds; if they go back instead, as soon as the page before has rendered.

`TransitionLink` ignores modified clicks, non-primary buttons, other targets and same-page links. Reduced motion and hidden tabs navigate instantly. The theme toggle uses `document.startViewTransition` with a clip-path circle from the click point (`flushSync` so next-themes applies the class inside the transition; a skipped transition is caught).

---

## Background stage

`BackgroundStage` lies behind every page. Bottom to top:

1. `CosmosCanvas` — a night sky in three depths with pointer and scroll parallax and an occasional shooting star, drawn only when it can be seen: at night, or by day through the hole in the 404.
2. `RotaryPress` — a printing press in the right margin (see below), on every page but the CV.
3. `MarginSign` — a shop sign in the left margin (see below), on every page that has a name.
4. `PageShape` — the page's red shape and, on the CV, the wall of old papers it opens (see *The page's shape*).
5. On the CV only, old paper: `.bg-crease`, the folds of the sheet; `InkMisregistration`, two very faint 45° halftone screens, a black one and a red plate a hair out of register, which follows the pointer and creeps with the scroll; four corner registration marks; `PressLamp`, a pool of warm light that follows the pointer; grain and a vignette. Only `transform` is animated, and under reduced motion all of it holds still.

The other pages have none of the fifth layer: their ground is one flat colour, so whatever is paper there looks pasted on, and nothing has to be composited over the text.

**The sign.** The page's name in the site's *other* language, as an outline as large as the margin allows: Chinese and upright on the English pages, English and lying on its side on the Chinese ones, so it never repeats the headline beside it. By day it is a sign that nobody has switched on; at night it is lit like the neon signs of Hong Kong, dimly enough to read beside. The layout makes the words on the server (`lib/signs.ts`: a title without its brackets, and of a Chinese one the last Chinese words), and the characters are in the small font file that both editions share. `hangSign` sizes it. A sign longer than the window rises, at up to two fifths of the page's speed, until its last letter has come in at the foot of the page, and a longer one gets smaller type for that; a shorter one sinks to the foot of the window. Under reduced motion it stands still, in type small enough for the whole name. The reading thread of a case study hangs between the sign and the text. It is painted from `data-glyphs` with a stroke under an opaque fill, which hides the contours that overlap inside a letter. Margins under 100 px go without it.

**The press.** The page is the paper that runs through a printing press. `lib/press.ts` sets the machine up from the window's size and the margin beside `.page` (`marginBesideText`): a flywheel, three rollers and the web of paper, none of them ever inside the reading column (tested for every window from 1280 px). Wheels that touch turn opposite ways, and the rim that faces the page moves up with it.

The wheels follow the *speed* of the scroll rather than its place. They take it up and lose it as heavy wheels do, and never turn faster than a calm pace. Each wheel is an SVG of its own that is painted once and then only turned; shading and paper are one still SVG above them, because light does not turn with a wheel. At rest it costs nothing.

It is ink at a sixth of its strength (`--line`, `--tone` on `.press`), outlines and hatching only, without a colour. Where the margin is narrower than 56 px (telephones, tablets, windows below 1280 px) there is no press. It stands still under reduced motion and for machines as well.

**Mobile stability.** The stage is `100lvh` tall rather than `inset: 0`, so mobile toolbars sliding in and out never resize it. `html { overflow-x: clip }` keeps anything an entrance animation slides in from off-screen from widening the phone's layout viewport; without it the browser zooms the whole page out and back while the animation runs.

---

## Pages

| Route | Composition |
|---|---|
| `/` | `CollageHero` (screen only, pinned: name, wedge, horse, chop, lead type, the plates to the projects and to the CV, the job he is looking for as a notice, the dictionary's entry), then the toolbar and `SheetIntro` → taped `article.cv-sheet` (identity + `dl` contacts with screen/print variants, two `Scatter` columns of `CvSection`s), then `CutUpPoem` (screen only). |
| `/education` | Poster hero (institution, `Seesaw` with the title and Readymade № 1 on the square, programme facts), the results with the CGPA as large as the window allows beside `CourseTower`, then `SemesterTrack`: four torn fields, black, white, grey and white, with ticket-stub courses. |
| `/projects` | Poster hero (`Seesaw` with the title and Readymade № 2 on the circle), `ProjectsGazette` (masthead, category sections, `paginateEdition`: three stories on the front, four on each inner page, 3D page turn), `EditionIndex` (every project with a link of its own, beside the stage for its emblem), the found-object mobile. A project without a video prints its poster in place of a photograph. |
| `/projects/[id]` | Title fitted on the server to a wide sheet and to a phone (`titleFit.ts`), lead photograph or poster (`DetailPhoto`; Pour Rice shows its app icon), actions, `FactSheet` (one low strip: the first figure in red on torn newsprint, the others on black), the overview set round `CaseEmblem` (larger when the story is short), the animated abstract beside the imprint (role, technology, courses, repositories; the shorter of the two columns keeps pace with the longer), then contributions, platforms (`OrbitDiagram`), `CaseFlow`, `CaseExhibits`, `CaseDispatches` where the case file has them, `DevTimeline` by month and the neighbouring stories. `dynamicParams = false`. |
| 404 | "4 ○ 4": two painted figures round a hole torn in the paper with Readymade № 3 in it, the message in ransom letters and a way home. |

Every page ends in the same **footer**: the paper is torn away and there is only ink behind it. On it stand the job he is looking for, the e-mail address set large, the other contacts, a link to the plain-text version of the page, and `FooterName`.

---

## Styling and theming

- `@import "tailwindcss"`, `@custom-variant dark (&:where(.dark, .dark *))`, `@theme` font and colour tokens.
- Design tokens are CSS custom properties on `:root` (light) and `:root.dark`; component CSS lives in `@layer components` and uses only tokens, so both themes and print are a matter of redefining variables.
- **Two grounds.** The CV lies on old paper; the other pages have a clean, cooler sheet (`.bg-stage[data-ground]`). `:root:has(…)` turns `--bg`, `--header-bg` and `--shape` over with it. The attribute is in the server's HTML, so the right ground is there at the first paint.
- **One design pixel.** `--px` is 1 px in a window of 1440 × 900 and grows with the window's width and height to 1.4 px. Sizes of type, and of the boxes that are measured by their text (the page, the header, notices, tickets), are multiples of it, so a page keeps its proportions on a large screen instead of shrinking to a strip of small print. In print it is 1 px.
- Papers and fields differ. The scraps (`--scrap`, `--newsprint`, `--kraft`) are dimmed at night to the grey of the newspaper, with deeper inks on them, and so are the cut-outs and the live prints (a filter). Whole fields (`--field-news`, `--field-white`, `--field-grey`) would still glare, so they turn dark and `--on-paper` turns pale.
- Cream is a paper and an ink. `--scrap` is the paper; what is lettered on black or on red takes `--pale`, which is the same in both themes. The drawn posters and abstracts use the same tokens through `PRESS`.
- Red comes in three strengths: `--shape` for the page's shape, `--red-ink` for large figures on fields, and `--red` / `--accent-text` for words, which is darker by day and lighter at night so that small print reaches 4.5:1. The newspaper sets its own.
- next-themes runs with `attribute="class"`, `defaultTheme="light"`, `enableSystem={false}` and `enableColorScheme={false}` — `color-scheme` comes from the stylesheet so print can force it to light.
- Icons (`components/icons.tsx`) are solid shapes with square ends, in the manner of Isotype, on one 24-unit square. The GitHub, LinkedIn and YouTube marks are those companies' own (paths from Simple Icons, CC0).

---

## Fonts

- **Merz Display** (`src/fonts/merz-display.woff2`, loaded with `next/font/local`) → `--ff-title`: Noto Serif Display cut down to weights 700–900 and widths 62.5–80 %, with its phonetic alpha in the place of the two-storey a and heavier hyphens. `build_title_font.py` makes it from the original. It covers Latin and Cyrillic; other characters fall through to the next family.

**The text faces** are cut down to the characters that the site uses by `build_site_fonts.py`. Google serves a Chinese face in about a hundred slices, and every page used to fetch two to four megabytes of characters that it never shows, behind 140 kB of declarations in the style sheet. (Next also takes the unlabelled slices of a Japanese face for Latin ones and preloads them all.) The script reads the sources, so it knows every character in the records, the messages and the components:

- **LINE Seed JP** 400/700 → `--ff-en`: English body text. Latin and the signs that the site uses, 22 kB each, preloaded.
- **Iansui** 400 → `--ff-zh`: Chinese body text and `lang="zh-HK"` elements.
- **Noto Serif HK** 900 → `--ff-title-zh`: Chinese headlines.
- **Noto Serif Display** italic, weights 300–400 → `--ff-title-light`: the quiet accent, and the name on the CV sheet.

Each Chinese face is two files, declared in the generated `han.css`: `…-both` holds what stands in both editions (street signs, the owner's name, the Chinese names of the courses) and `…-chinese` the rest. Every declaration lists its characters (`unicode-range`), so an English page never fetches the large files, and a sign that no face has does not make the browser try them all. When new copy brings a new character, `fonts.test.ts` names it and the script is run again; until then a system font stands in for it.

From `next/font/google` come only the two small collage faces:

- **Unbounded** (variable, Latin + Cyrillic) → `--ff-display`: stamps, cut-out letters, label tape, kickers. Not preloaded.
- **Special Elite** → `--ff-type`: typewritten scraps, ticket serials, cut-up slips; never used at display sizes. Not preloaded.

---

## Print

`@media print` turns the CV into a two-page A4 document:

- `@page { size: A4; margin: 12mm 13mm }`, all colour tokens redefined to black/white, `color-scheme: light !important`.
- Chrome and decoration are hidden (`.no-print`, header, footer, background, page cover, opening sequence, cursor, modal, landing poster, cut-up poem, tape, stamps).
- Scramble text that has not resolved prints its real text (`.glitch-base { opacity: 1 !important }`, overlay hidden).
- Shadows, filters, text shadows, animations and transitions are removed inside `<main>`; GSAP leftovers (`opacity`, transforms, `clip-path`) are overridden for `[data-fx-hide]` content and the sheet.
- Print-specific type scale in pt; contact rows switch to printable URLs (`.print-only`); entries avoid breaking across pages.

---

## Accessibility and reduced motion

- Decorative layers (background, cover, cursor, cuts, scraps, diagrams, glitch overlays) are `aria-hidden`; text effects keep the real text. A drawing has one sentence that says what it shows.
- `prefers-reduced-motion: reduce` → no pinning, no gliding, no displacement, fades only, a still sky, a still press, the page's shape printed once, the sign in the margin still, and CSS loops stopped.
- Contrast is held to 4.5:1 for small text and 3:1 for large, against what is really behind it, in both themes.
- Skip link, visible focus rings, `aria-current` in navigation, `aria-pressed` on the newspaper's sections, a live region for the story count, a video dialog with everything behind it inert, and a "Read the CV" plate that takes the focus along.

---

## Testing

`npm test` runs Vitest:

| File | Covers |
|---|---|
| `data.test.ts` | 15 projects / 30 unique videos / 19 courses, references between data, ISO dates, newest-first timelines, private collaborations unlinked, bilingual completeness, matching message keys and placeholders, British spelling, every model's files present and credited, an abstract for every project and a poster for every project without a video, exhibits on disk |
| `plain/plain.test.ts` | The Markdown edition: every page in both languages and nothing else, complete addresses, the invitation and the job wish word for word, no decoration or leftovers, privacy, `llms.txt` format, the writer's escaping |
| `glance.test.ts` | The job wish on the poster, on the CV sheet and in the footer; the invitation on none of the designed pages |
| `structured-data.test.ts` | Every graph typed and complete, links in full, co-authors credited, no birth date, age, telephone number or private link |
| `proxy.test.ts` | Which addresses get a language, `.md` and `Accept: text/markdown`, renamed addresses |
| `shapes.test.ts` · `tower.test.ts` · `titleFit.test.ts` | Outlines, pairing and tearing; every pose finite and behind its object; red a small accent beside the reading; the tower's rows; every title inside the page |
| `passages.test.ts` · `useGlide.test.tsx` | Where a visitor who stops between two views is taken, who is left alone, that nobody is ever pulled back, and that any press takes the page over |
| `detail.test.ts` | Which screens get the full scans, and how finely a stage is drawn |
| `press.test.ts` | The press beside the text and never in it; neighbours turning opposite ways, with the paper threaded between them; a speed that stays calm and always dies away |
| `signs.test.ts` | A sign for every project, in one line and in one language; clear of the text in every window; its last letter shown by the foot of the page |
| `abstracts/drawings.test.tsx` | Drawings send one sentence and no loose words, and are complete in the browser |
| `collage.test.ts` · `cuts.test.ts` · `emblems.test.ts` | Seeded generators, torn edges, ransom glyphs, lossless cut-up; every cut's size and credit; an emblem for every project, with a sound outline and parts of one size |
| `share.test.ts` · `fonts.test.ts` | The pictures for shared links: as large as the metadata says, and light enough for a chat; the Chinese faces hold every character that the site uses |
| `profile.test.ts` · `youtube.test.ts` · `text-fx.test.ts` · `i18n-text.test.ts` | Age boundaries in Hong Kong time; video links and stills; lossless segmentation, glitch pools and hold times; no word lost to a drop cap |
| `collage/CollageHero.test.tsx` | Everything on the landing poster back in place after a trip down to the CV and up again, twice |
| `readymade/ahead.test.ts` · `readymade/useLive.test.tsx` · `seesaw.test.ts` | What is sent for, when, and once only; how a living figure arrives, is late, fails or stays a print; the word on the seesaw never leaping into the text above it |
| `stillEdition.test.tsx` · `reveal.test.ts` · `readymade/room.test.ts` · `readymade/release.test.tsx` | Nothing hidden from a visitor that never scrolls; what waits for a page change or the opening, and until when; the baked room is whole; a canvas that leaves the page gives its graphics context back, and one that stays keeps it |
| `opening/*.test.ts` | When the opening plays and who gets the still page; ribbon geometry; labels in order, five seconds, the first of them flat; name, card, word and hole in their places in every window; a saying drawn by chance and never twice running |
| `name.test.ts` · `yesterday.test.ts` | The name in strips, led by the family name; yesterday in Hong Kong time, and no present year written down in copy or components |

---

## Adding content

- **New project**: add an entry to `PROJECTS` in `src/lib/projects.ts` (unique `id`, bilingual fields, course codes that exist in `education.ts`, ISO dates), an emblem in `src/lib/emblems.ts` and an animated abstract in `components/abstracts/works/`; without a video it also needs a poster in `components/posters/`. The route, sitemap entry, Markdown page and structured data follow by themselves. Run `npm test`.
- **New video**: append to the project's `videos` with its date and kind; the photographs, the counts and the timeline update by themselves.
- **New UI label**: add the key to both `messages/en.json` and `messages/zh-hk.json`.
- **New Chinese character**: when `fonts.test.ts` names one, run `python src/fonts/build_site_fonts.py <folder for the originals>` (needs fonttools and brotli; it fetches the originals itself).
- **New printers' cut**: add the picture's recipe to `scripts/print_cuts.py`, run it, list the result in `src/lib/cuts.ts` and credit the source in `public/images/cuts/CREDITS.txt` (public domain or CC0 only).
- **New emblem**: print its cut with the `EMBLEM` settings, copy the outline that the script prints into `src/lib/emblems.ts`, and give the object one gesture in `components/emblem/gestures.ts` (small, little of it to the left, where the text stands, and ending where it began).
- **New found object**: prepare the model as under *Adding a model*, add an entry to `FOUND_OBJECTS` in `src/components/objets/objects.ts` and a spot in both `WIDE` and `NARROW`, add it to `MODELS` in `data.test.ts`, and bake both prints of the mobile.
- **New pose for the page's shape**: add it to `POSES` in `src/lib/shapes.ts`, sized from its object, and mark the section with `data-shape`.
- **New effect**: build it in `components/fx/` following the component pattern above.

---

## Deployment

Vercel builds with `next build`; every page in both languages, its Markdown version and the text files are written ahead of time. The pages that show a date or the age are written again once a day, and `proxy.ts` handles addresses without a language. Vercel Analytics and Speed Insights are mounted in the locale layout. The domain stands behind Cloudflare, whose e-mail obfuscation is switched off for the page by the `email_off` comments in the layout, so that the address stays readable without a script.
