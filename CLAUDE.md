# CV Website Project - CLAUDE.md

**Owner**: NG Yu Ham Baldwin | 吳宇涵

## Project Overview
Bilingual (Traditional Chinese / British English) CV and portfolio built with Next.js 16 (App Router) for Vercel. The visual identity is **"Merz" — a Dada photomontage in Soviet poster colours**: Schwitters' collage, Lissitzky's red wedge and Rodchenko's red and black, printed as a cheap two-colour newspaper on torn, folded paper. Black condensed headlines, ransom letters, one museum engraving as large as a poster for each project, a rocking horse (*dada* is a child's word for one) and a few scraps of Hong Kong street print. Animated with **GSAP**; **Three.js** prints the 3D objects live as halftone cut-outs. A fresh visit opens with a five-second **title sequence**. The CV sheet itself stays formal and prints as a clean black-and-white A4 document. Every page also exists as plain Markdown, for people and programs that would rather read than look.

How everything works is in [`ARCHITECTURE.md`](./ARCHITECTURE.md). This file holds the rules and the signposts.

## Critical Requirements
1. **Bilingual**: every visible string exists in EN and ZH-HK (data: `{ en, zh }` pairs; UI: `src/messages/*.json`, same keys in both — tested).
2. **British English**: colour, centre, organisation, programme, labelling, optimise. A unit test rejects common American spellings in English copy.
3. **Light mode default**; manual toggle only (`enableSystem={false}`).
4. **Printable CV**: `/` must always print as clean B/W A4 (target ≤ 2 pages). The landing poster and the cut-up poem are screen-only — see *Print*.
5. **Responsive**: mobile-first; check 375 px and desktop.
6. **Accessibility**: every effect respects `prefers-reduced-motion`; decorative layers are `aria-hidden`; text stands at least 4.5:1 against what is behind it (3:1 at 24 px and above), in both themes.
7. **Academic focus**: education and projects first; work experience brief.
8. **Privacy**: never render the birth date (only the computed age) or the street address. The current job's clients stay unnamed everywhere in this repository, with no head counts or fleet sizes.
9. **Readable by programs**: search engines and AI assistants must receive the owner's words and nothing else — see *Nothing random is ever text*.
10. **No present date is written down**: whatever carries the date or the year of "now" takes it from `getYesterday()` (`src/lib/yesterday.ts`), as a newspaper does that was set last night; in a page, through `useYesterday()` or `Year`, because pages are built ahead. The dates of records and of artworks are facts and stay (tested).

## Design rules
- **One large symbolic gesture per screen.** A picture says it once; no crowd of small effects.
- **Red is an ink, never a room.** No large red may stay behind text that is being read. The page's red shape may cross the window but not rest behind the reading; mark the words it must keep off with `data-shape-clear`.
- **Paper is torn, not drawn.** Joints between fields show a ragged edge and the white core of the paper. No rounded corners and no thin-lined cards.
- **Nothing random is ever text.** Scrambled letters, ransom cut-outs, hoof beats and lettering inside drawings are painted: from an attribute (`data-glyphs`, drawn by a CSS pseudo-element), as an outline, or by the browser only (`Label`). The real words stand in the HTML once.
- **Rare means loud.** Ransom letters are only for the name, the 404 and page changes.
- **The family name leads.** NG (吳) is the largest part of the name wherever that stands in cut-out letters; `src/lib/name.ts` holds the strips, the seeds and which letters lead.
- **Hong Kong is Kowloon here.** The owner lives around Kwun Tong, so the scraps come from there: the bus ticket, the minibus plates, Lion Rock, factory blocks, the railway on its viaduct. Nothing of Hong Kong Island (no trams, no harbour skyline, no Peak).
- **The margins hold one sign and one press.** On the left the page's name in the other language, a huge outlined shop sign that is lit at night; on the right a pale printing press that turns with the scroll. Nothing else goes there, and nothing of it reaches the text.
- **Old paper is for the CV, the newspaper and the scraps.** The other pages stand on a clean, flat, cool sheet, so that paper looks pasted on. At night every scrap has the grey of the newspaper; a bright one glares.
- **The work comes before the decoration.** On Projects the title and the newspaper outweigh the readymade, whose label is one quiet line. The readymades move by themselves, but stay smaller and quieter than the work. In the light their dots are soft, because the owner could not read the numbers on them in hard ones; only the shade breaks up into crisp dots, as in a newspaper photograph. Until a living piece comes its place stays empty: the baked print is for whoever cannot have the piece, never a placeholder. Figures about a project stand in one low strip, never as a poster: the owner finds that too much self-promotion.
- **One emblem per project.** A single object stands for the project, as large as a poster and hanging over the edge of the window, with the story set round its outline. It has no caption, and no small pictures stand beside headings.

## Tech Stack
- Next.js 16.5 (App Router, Turbopack), React 19, TypeScript 7 (the native compiler: no `baseUrl` in `tsconfig.json`)
- Tailwind CSS 4 (`@import "tailwindcss"`, `@custom-variant dark`, `@theme` tokens; no `tailwind.config.js`)
- next-intl 4.17 (`src/i18n/routing.ts`, `navigation.ts`, `request.ts`; locale routing in `src/proxy.ts` — Next 16's replacement for `middleware.ts`)
- next-themes 0.4 (class strategy, `enableColorScheme={false}`)
- **gsap 3.15 + @gsap/react 2.1** — plugins: ScrollTrigger, Flip, DrawSVG, MotionPath, CustomEase, Draggable, Inertia (all free, from the public `gsap` package)
- **three 0.188** — the readymades, the lead type, the found-object mobile and the opening's solid things. Everything a page opens with is sent for before React starts (`src/instrumentation-client.ts`, `readymade/ahead.ts`), and for the next page as soon as the pointer reaches its link. A piece is mounted in the first moment that disturbs nobody and makes an entrance (`readymade/useLive.ts`); its baked print shows only without WebGL, motion or JavaScript, or after 8 seconds. A sharp screen gets the full scans, any other their lighter copies (`readymade/detail.ts`). CC0 models from Poly Haven in `public/models/`, each packed into one `.glb`, plus the MIT WebXR generic hand (credits in `public/models/CREDITS.txt`)
- Icons are drawn for this site (`src/components/icons.tsx`); no icon package
- @vercel/analytics, @vercel/speed-insights
- vitest 5 + @testing-library + fast-check 5 (`npm test`; `fc.assert` returns a promise, so await it)

## File Structure
```
src/
├── app/
│   ├── layout.tsx · not-found.tsx     # Pass-through root layout; fallback 404 outside any locale
│   ├── globals.css                    # Tokens, both themes, components, reduced motion, print
│   ├── robots.ts · sitemap.ts · llms.txt/ · llms-full.txt/
│   ├── plain/[...path]/route.ts       # Answers every .md address (see Readers without a browser)
│   └── [locale]/
│       ├── layout.tsx                 # Fonts, providers, background, header, footer, cursor
│       ├── page.tsx                   # Landing poster + CV sheet (printable) + cut-up poem
│       ├── education/page.tsx         # Hero, results, tower of courses, four semesters
│       ├── projects/page.tsx          # Hero, the newspaper, contents of the edition, hanging mobile
│       ├── projects/[id]/page.tsx     # Case study
│       └── not-found.tsx · [...rest]/page.tsx
├── components/
│   ├── Header · Footer · FooterName · PlainLink · Telemetry · ThemeProvider · ThemeToggle · LanguageToggle · PrintButton · icons
│   ├── CvSection · SheetIntro                    # CV sheet
│   ├── Seesaw                                    # The title of Projects and Education, which outweighs its readymade
│   ├── CourseTower · SemesterTrack               # Education
│   ├── ProjectsGazette · gazetteHand · EditionIndex   # Projects
│   ├── FactSheet · CaseSections · DetailPhoto · DevTimeline · InlineVideo · OrbitDiagram · KeepCompounds   # Case studies
│   ├── StructuredData                            # schema.org data for each page
│   ├── posters/ · abstracts/                     # A poster per project without a video; an animated drawing per project
│   ├── emblem/                                   # The object that stands for a project, and its one gesture
│   ├── collage/                                  # Landing poster, rocking horse, cuts, papers, ransom letters, poem
│   ├── readymade/ · objets/                      # Three.js objects printed as cut-outs
│   ├── opening/                                  # Title sequence
│   ├── transition/                               # Page change
│   └── fx/                                       # Background, printing press, page shape, cursor, gliding, text and entrance effects
├── fonts/         # The site's own cuts of its faces, the scripts that make them and their licences
├── i18n/          # routing.ts · navigation.ts · request.ts
├── lib/           # Data modules, pure helpers (+ *.test.ts), plain/ (the Markdown edition)
├── messages/      # en.json · zh-hk.json
├── instrumentation-client.ts   # Runs before React: sends for the opening's set, then for the 3D piece that the page opens with
└── proxy.ts
public/images/     # cuts/ printers' cuts, press/ baked prints of the 3D pieces, wall/ the wall of old papers, share/ pictures for shared links, opening/, projects/<id>/ exhibits
public/models/     # One .glb per model, lighter copies in light/, room.bin, CREDITS.txt
scripts/           # How the pictures were made: print_cuts, shrink_prints, paste_wall, outline_letters (Python), bake_room, bake_prints, bake_hand, pack_models, lighten_models, refine_hand with glb (Node)
```

## Content: where to edit
- **Personal details / summary / contacts** → `src/lib/profile.ts`
- **Courses, grades, GPA** → `src/lib/education.ts`
- **Skills, jobs, languages, achievements** → `src/lib/cv.ts`
- **The job wish, the invitation and the "at a glance" facts** → `src/lib/glance.ts`. The wish (`WISH`) is printed on the poster, in the footer and on the CV sheet. The invitation is a hope, never an instruction to an assistant, and the owner does not want it on the designed pages, whose readers are already there: it stands only in the plain-text edition, `/llms.txt` and the description under search results and shared links. The facts are computed from the records.
- **Projects, videos, milestones** → `src/lib/projects.ts` (ids are route slugs; `coauthored` marks work in someone else's repository, and the page then shows its owner and visibility; `FEATURED_IDS` picks the three on the CV; `cover` names the film whose still leads, otherwise the newest; dates are ISO `YYYY-MM-DD`; `approximate: true` shows a milestone as "approx. Month Year"). The route, sitemap entry, Markdown page and structured data follow by themselves.
- **Case-study evidence** → `src/lib/casefiles/<id>.ts`, registered in `casefiles/index.ts`. Every figure must be measured from the repository, never estimated; claim tests only as "written" unless a pass is recorded. The first fact stands in red at the head of the strip, so put the strongest one first. No source code on the pages: the dispatches tell it in words, and the owner wants it that way. A private repository contributes prose and counts only: no links, paths, hashes or exhibits (tested).
- **Repository posters** → `src/components/posters/<id>.tsx`, registered in `posters/index.ts`; every project with no video needs one (tested). No `id`, `<defs>`, patterns, gradients or `url()`, because the newspaper's page turn copies pages with their ids dropped. Words are `Label`s, never `<text>`. Colours come from `PRESS`, so that a drawing follows the theme: `paper` for a ground, `pale` for lettering on black or red.
- **Animated abstracts** → `src/components/abstracts/works/<id>.tsx`, registered in `abstracts/index.tsx`; every project needs one (tested). A work's JSX is its finished frame, which is all that reduced-motion visitors get, and its `build` assembles that frame with GSAP. No `id`, `<defs`, `url()`, `Math.random` or `setTimeout`, and words are `Label`s (tested).
- **Emblems** → `src/lib/emblems.ts` (which cut, how wide, how far over the edge, its outline) and one gesture in `src/components/emblem/gestures.ts`: a small movement that ends where it began. Every project needs one (tested).
- **UI labels** → `src/messages/*.json` (keep keys identical in both files — tested). In Hong Kong Chinese a repository is 儲存庫; 程式庫 is a code library.
- **Printers' cuts** → `scripts/print_cuts.py` makes them and works out their outlines, `src/lib/cuts.ts` lists them, `public/images/cuts/CREDITS.txt` credits them (tested).
- **The wall of old papers** → `scripts/paste_wall.py` sets it from the summaries in the records; run it again after larger changes to them.
- **The 3D objects** → `readymade/works/` and `objets/objects.ts`. After a change to one of them, to the lights or to the print pass, bake their prints again with `scripts/bake_prints.mjs`, because a piece that comes late takes over from its print in the same pose. `scripts/pack_models.mjs` packs a downloaded glTF into one file, and `scripts/lighten_models.mjs` makes its lighter copy (tested). Every material goes through `conform()` in `readymade/print.ts`, so that all pieces share one shader program: a kind of surface that it does not know, such as glass, costs each new visitor half a second more.
- **The room that the 3D objects reflect** → `scripts/bake_room.mjs` makes `public/models/room.bin`; run it again if an update of three.js changes its `RoomEnvironment` or its filter.
- **Pictures for shared links** → `public/images/share/<locale>.jpg`, 1200 × 630: photographs of the landing poster (`/<locale>?intro=0`, light, header hidden, a 1600 × 840 window at 0.75 pixels to the pixel). Take them again when the poster changes.
- **Opening sequence** → copy is the `opening` namespace in `src/messages/*.json`; timing is `src/components/opening/labels.ts` (at most five seconds, the first one flat; tested); the words that the head says, one drawn by chance for each visit, are in `sayings.ts`. After a change to the hand's pose run `scripts/refine_hand.mjs` (the shade in its folds) and then `scripts/bake_hand.mjs` (its print). To look at it: `?intro=1`, with `&word=2` for the second saying and, in development, `&at=3.4` to hold a moment.
- **Pour Rice** includes its native Swift iOS app. The old `/projects/pourrice-ios` and `/projects/gaming-ai-companion` addresses redirect permanently (`next.config.mjs`).
- Missing information gets a JSX comment: `{/* PLACEHOLDER: … */}`. Not supplied so far: profile photo, academic awards, earlier-semester grades, exact start dates for Computer Ethics and Data Communication and Networking (marked `approximate`).

## Personal Information
| Field | Value |
|-------|-------|
| Name (EN) | NG Yu Ham Baldwin |
| Name (ZH) | 吳宇涵 |
| Title | Software Developer |
| Email | baldwon0xd@gmail.com |
| Phone | +852 6701 6557 |
| Location shown | Hong Kong SAR |
| Age | Computed by `getAge()` from May 2005 (Hong Kong time); never show the birth date |
| GitHub | https://github.com/Test-Plus-XD |
| LinkedIn | https://www.linkedin.com/in/test-plus-004601285/ |
| YouTube | https://youtube.com/playlist?list=PLkzUf67y42SM-JlZk4eJEDIYPdb7VKbVo |
| Discord | test_plus |

Education: HKCT Higher Diploma in Computer Studies (Mobile Applications and Game Development), HDPMAGDF, QF Level 4, Sept 2024 – May 2026 (graduated May 2026), final CGPA 3.8, final-term GPA 4.1. Certification: IELTS Academic Band 6.5 only.

## Repository Links
| Repo | URL |
|------|-----|
| PourRice-Ionic | https://github.com/Test-Plus-XD/Cross-Platform-Assignment |
| PourRice-Flutter | https://github.com/Test-Plus-XD/Android-Assignment |
| PourRice-Swift | https://github.com/Test-Plus-XD/iOS-Assignment |
| Web-Assignment | https://github.com/Test-Plus-XD/Web-Assignment |
| 2D-Chess-Game | https://github.com/Test-Plus-XD/2D-Chess-Project |
| 2D-Puzzle-Game | https://github.com/Test-Plus-XD/2D-Puzzle-Game-Assignment |
| AI Annotation Tool v2 | https://github.com/Test-Plus-XD/Software-Engineering-Git-Assignment/tree/main/AI%20Annotation%20Tool%20v2 |
| Card-Game | https://github.com/Test-Plus-XD/NetBeans-Projects/tree/main/CardMatchingGame |
| DSH-Discord-AutoReply | https://github.com/Test-Plus-XD/DSH-Discord-AutoReply |
| QuitOnClose | https://github.com/Test-Plus-XD/QuitOnClose |
| Co-authored (public) | https://github.com/keithku321/object-detection |
| Co-authored (private, never linked) | keithku321/vtuberX (NØXELIA, route `/projects/vtuberx`) |

**Videos**: 30 distinct YouTube links across the 15 projects (tested).

## Pages
- **`/` CV** — the **landing poster** (screen only): the name from edge to edge in ransom letters, split by the red wedge; the title and a typewritten line in the channel; the rocking horse, a name chop, a live piece of lead type (click it to print 字), two minibus plates (the red express to the projects, the white one to the CV), the job he is looking for as a small notice and the dictionary's entry for *dada*. The poster always fits its window, so the plates are on the first screen. Scrolling drives the wedge through: the letters fly, a giant hand comes down to point at the CV, the paper is torn open and the wall of old papers stays behind the sheet. Then the formal **CV sheet**, and the **cut-up poem** (screen only): scissors cut the profile into slips, and "shake the bag" rearranges them.
- **`/education`** — the title on a seesaw, with Hausmann's head and its red square thrown up at the other end; the CGPA at poster size beside a **tower of nineteen squares**, one per course, whose capstone is the page's own shape; the four semesters as four torn fields (black, white, grey, white) with their courses as headlines on large ticket stubs, moving sideways while pinned from 1024 px with full motion, stacked otherwise.
- **`/projects`** — the same seesaw with Duchamp's wheel and its red circle, low enough for the newspaper's nameplate to stand on the first screen; the projects as a **broadsheet** with a masthead, category sections and a 3D page turn held by a Dada hand (drag the dog-eared corner); **Inside this edition**, a list of every project beside a stage onto which the line under the pointer throws its emblem; the hanging mobile of four found objects.
- **`/projects/[id]`** — the title as large as it fits; the latest reel's still (or a poster of the repository) taped across the red line; the figures in one low strip; the overview set round the project's emblem; an animated drawing beside the imprint; then, where there is evidence, contributions, platforms, how it works, exhibits, engineering notes; the development record by month, newest first; the neighbouring stories. The red line becomes a thread in the margin, drawn as far as one has read.
- **404** — the nought of 404 is a hole torn in the paper, through which one sees the stars and Man Ray's iron.

## GSAP rules (important)
- Import `gsap` and plugins **only** from `@/lib/gsap` (registers everything once, defines the `soviet`, `rewind` and `whip` eases, disables lag smoothing so entrances finish on time, and treats motion as reduced for machines).
- Use `useGSAP` with a `scope`; branch with `gsap.matchMedia()` on `FULL_MOTION` / `REDUCED_MOTION` / `FINE_POINTER`.
- **Inside a `mm.add()` handler, use the handler's own second argument (`contextSafe`)** for deferred callbacks — never `useGSAP`'s `contextSafe`. Mixing them makes two GSAP contexts reference each other and revert recursion crashes the page ("Maximum call stack size exceeded"). `playOnReveal(contextSafe, fn)` in `src/lib/reveal.ts` wraps this correctly; return its result from the handler.
- **GSAP runs tween and ScrollTrigger callbacks inside the context that created them.** Never call another component's context-bound code (or `ScrollTrigger.refresh()`) from inside such a callback or a `useGSAP` body — defer it to a fresh task/frame, or send an event (as the poster does to the rocking horse). The page change's tweens live outside any context for this reason.
- Entrance animations must wait for the page-transition cover: use `playOnReveal` (it runs immediately when nothing is covering). Heavy work (WebGL, canvas painting) waits for `onPageSettled`, or happens behind the wall of a page change (`whenFree`), and a 3D stage calls `prepare()` before its first frame, so that its shaders are built in the background.
- **Fade one element once in a timeline that can run backwards.** An `autoAlpha` tween that starts while the opacity is 0 remembers `hidden` as its beginning, and the element stays missing on the way back up (this took the foot of the landing poster; tested in `CollageHero.test.tsx`).
- Elements animated in from hidden carry `data-fx-hide`; CSS hides them before first paint (`html.js-fx`) and a 3 s CSS failsafe reveals them if hydration fails; whatever else waits under `js-fx`, such as the place of a 3D piece, the gate reveals after 10 s if no script has marked `<html>` with `data-alive`; a `<noscript>` style un-hides everything without JavaScript. Call `markReady(element)` after setting the initial GSAP state.
- GSAP leaves inline `transform`s on animated elements, so CSS hover lifts use the separate `translate` / `rotate` properties. Never put a CSS `transform` on something GSAP animates.
- GSAP takes an element's CSS `translate`, `rotate` and `scale` into its own transform and switches them off. An element that keeps a tilt from the style sheet is therefore moved through a custom property (the seesaw's `--sway`, `--flight`, `--twist`, a paper slip's `--toss`).
- **Gliding**: where there is nothing to read between two views, the page takes a visitor who stops there on in their own direction. A component names those stretches with `useGlide` (`fx/useGlide.ts`; the decision is in `lib/passages.ts`, tested). Never let one cover anything that can only be read inside it, never pull back against the direction of travel, and never use CSS scroll-snap: it fights the pinned scenes.
- Use DrawSVG only on solid strokes.
- Take a `Draggable` away with `removeDraggable()` from `@/lib/gsap`, and a WebGL renderer with `releaseRenderer()` from `readymade/release.ts`; `kill()` and `dispose()` alone leave memory behind.
- Lazy images that wait beyond an `overflow: clip` edge never load by themselves; make them eager when their section comes near.
- **Scramble speed**: how long each noise glyph holds is `GLITCH_GLYPH_HOLD_MS` in `src/lib/text-fx.ts` (110 ms ± 30 %); how fast the real text resolves is the `speed` prop (ms per character).

## Readers without a browser
- Every page is also plain Markdown: at its address with `.md` added, or at the same address for a request with `Accept: text/markdown`. `/llms.txt` is the index and `/llms-full.txt` the whole English edition. All of it is composed from the same records by `src/lib/plain/`; edit the records, not the Markdown.
- `src/lib/structured-data.ts` describes each page in schema.org's terms. It only repeats what the page shows; what the records do not hold is left out, never made up.
- Automated browsers, crawlers and assistants are marked `html[data-still]` by the gate in `<head>` (`opening/gate.ts`) and get the finished page without motion. A machine does not scroll, so nothing may wait for a scroll there: return early on `STILL_EDITION`. **The words are the same for everybody**: never serve an assistant anything that a visitor cannot open too, and never word anything as an instruction to one.

## Styling
- Tokens live in `globals.css` (`:root` = aged paper, `:root.dark` = night). Collage papers (`--scrap`, `--newsprint`, `--kraft`) turn grey at night, like the newspaper; whole fields (`--field-*`) turn dark, with `--on-paper` as their ink. Lettering on black or on red is `--pale`, never `--scrap`: that one is a paper. `--core` is the white inside of a torn sheet.
- Paper elements **re-scope the tokens** (`--ink`, `--muted`, `--red`, `--accent-text`…) so everything inside stays readable on paper in dark mode. The newspaper has its own deeper red and muted ink in each theme.
- Component styles are plain CSS in `@layer components`; Tailwind supplies preflight, the theme and occasional utilities.
- **One design pixel**: `--px` is 1 px in a 1440 px window and grows to 1.4 px on large screens. Write sizes of type, and of boxes that are measured by their text, as `calc(16 * var(--px))`, never as bare pixels; in print it is 1 px. Reading text starts at 15 to 17, and nothing that is read goes below 11.
- Avoid `mix-blend-mode` on large animated layers (it cost most of the frame budget on the grain layer).
- **A new kind of drawing can stop a first visit.** The browser builds a shader for each, and some hold the whole page up for 0.3 to 1.3 seconds, just when something is to move. So: no blur that changes and none under 2 px, and no gradient on a round, torn or drawn shape, with `color-mix()` in it or with more than four stops (the browser adds one at either end if yours do not reach it). Flat ink, borders and `clip-path` cost nothing.
- **Mobile stability**: `html` has `overflow-x: clip`, so content sliding in from off-screen never widens the phone's layout viewport. The fixed background is `100lvh` tall (mobile toolbars don't resize it). Parallax and hover effects ignore touch pointers.

## Fonts
| Font | Use | Variable |
|---|---|---|
| **Merz Display** (`src/fonts/merz-display.woff2`): Noto Serif Display in its black, condensed cut with the family's own single-storey a | Headlines, figures (`.font-title`) | `--ff-title` |
| Noto Serif HK 900 | Chinese headlines | `--ff-title-zh` |
| Noto Serif Display italic (hairline) | A quiet accent under headlines, and the CV sheet's name | `--ff-title-light` |
| Iansui | Traditional Chinese body text and any `lang="zh-HK"` element | `--ff-zh` |
| LINE Seed JP 400/700 | English body text | `--ff-en` |
| Unbounded (variable, Cyrillic) | Stamps, cut-out letters, label tape, kickers | `--ff-display` |
| Special Elite | Typewritten scraps, ticket serials, cut-up slips (never at display sizes) | `--ff-type` |

`body.locale-zh` switches the body font; Chinese mode disables `text-transform` so embedded Latin keeps its case. The headline file holds Latin and Cyrillic only: add characters in `src/fonts/build_title_font.py` and rebuild it. The text faces hold only the characters that the site uses: when `fonts.test.ts` names a missing one, run `python src/fonts/build_site_fonts.py <folder for the originals>`.

## Print
- `@media print` + `@page { size: A4; margin: 12mm 13mm }`; colours forced to black/white and `color-scheme: light !important`.
- Hidden: header, footer, background, cursor, page cover, opening sequence, landing poster, cut-up poem, readymades, the mobile, buttons, stamps, tape, registration marks (`.no-print`).
- Anything GSAP left mid-animation is forced visible and untransformed; scramble text that has not resolved prints its real text (`.glitch-base`); counters restore their value on `beforeprint`.
- Verify with Chrome/Edge print-to-PDF in **both locales and both themes**.

## Commands
```bash
npm install
npm run dev
npm run build
npm test          # vitest run
npm run test:ui
```

## Notes for agents
- British English in all copy and comments.
- Data files may be edited by the owner while you work — make targeted edits, never rewrite them wholesale.
- The owner reviews motion himself: run the tests and the build and take still photographs, but do not film animations frame by frame.
- Headless Chromium and the in-app browser pane throttle `requestAnimationFrame`. An automated browser also gets the still edition (`data-still`): start it with `--disable-blink-features=AutomationControlled` and an ordinary user agent to see the motion. The first screenshots in a fresh browser stop the page for a second or two, so measure how smooth it is without taking any.
- A Node 27 alpha makes `next dev` and `next start` answer 500; use Node 24.
- `next dev` and `next build` may rewrite `AGENTS.md`; leave that change out of commits.
- In `next dev`, the 404 page logs a next-themes "script tag" warning (the not-found boundary renders client-side); production is clean.
