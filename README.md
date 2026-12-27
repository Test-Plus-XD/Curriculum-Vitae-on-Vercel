# NG Yu Ham Baldwin (吳宇涵)
## Curriculum Vitae & Academic Portfolio

A bilingual (English / Traditional Chinese) curriculum vitae and portfolio presenting my studies, technical skills and software projects as a Computer Studies graduate of the Hong Kong College of Technology (HKCT).

Live site: [test-plus.work](https://www.test-plus.work/en) · 繁體中文: [test-plus.work/zh-hk](https://www.test-plus.work/zh-hk)

It serves as:
- a professional CV that prints cleanly on A4 for formal applications, and
- a record of coursework, grades, projects and recorded demonstrations.

## Profile

Higher Diploma graduate in Computer Studies (Mobile Applications and Game Development), HKCT, May 2026 — final CGPA **3.8**, final-term GPA **4.1**. Hands-on full-stack experience across web, Android and iOS, most fully shown in **Pour Rice**, a cross-platform vegetarian restaurant discovery, booking and promotion platform I designed, built and deployed on my own as my Final Year Project.

## What's on the site

| Route | Content |
|---|---|
| `/` | A landing poster, then the printable CV: profile, education, selected projects, experience, skills, languages, IELTS, achievements |
| `/education` | Programme facts, results and all 19 courses across four semesters |
| `/projects` | Fifteen projects as a newspaper, by section: Mobile, Web, Desktop, Game, Backend and AI |
| `/projects/[id]` | Case studies with measured facts, how it works, engineering notes, repositories and a newest-first development record of recorded videos |

Every page is available in English (`/en`) and Traditional Chinese (`/zh-hk`), in light and dark themes.

### Reading it without a browser

Every page is also plain Markdown: add `.md` to its address (for example [`/en/projects/pourrice.md`](https://www.test-plus.work/en/projects/pourrice.md)), or ask for `text/markdown`. [`/llms.txt`](https://www.test-plus.work/llms.txt) is an index of the site and [`/llms-full.txt`](https://www.test-plus.work/llms-full.txt) the whole English edition in one file. All of it says what the designed pages say, and nothing more.

## Design

A Dada photomontage in Soviet poster colours: Schwitters' *Merz* collage, Lissitzky's red wedge, Rodchenko's red and black, printed as a cheap two-colour newspaper. The CV lies on old folded paper; the other pages are a clean sheet with the scraps pasted on. One large gesture belongs to each screen, red is an ink and never a room, and paper is torn, not drawn. Effects are built with **GSAP**, plus **Three.js** for the 3D objects:

- **One shape per page** — a wedge drives through the name on the landing poster and tears the paper open; a square stands behind the statue on Education and then becomes the capstone of a tower of nineteen squares, one for each course; Projects has the circle, a case study a line that turns into a thread in the margin, and the 404 a hole. Between pages the shapes melt into one another.
- **The landing poster** — the name from edge to edge in cut-out letters, a rocking horse (*dada* is a child's word for one), a piece of Hong Kong lead type that prints where it is clicked, and two minibus plates: the red express goes to the projects, the white one to the CV.
- **The seesaw** — on Projects and Education the title lies on a red beam and outweighs the work of art at its other end.
- **Readymades** — Dada sculptures rebuilt in Three.js from CC0 scans and printed live as red-and-black cut-outs, soft in the light and in crisp halftone dots in the shade. Each makes an entrance as soon as the page is there, in finer detail on a sharper screen: Hausmann's *Spirit of Our Time* on Education, Duchamp's *Bicycle Wheel* (spin it) on Projects, Man Ray's *Gift* on the 404, and a mobile of four things found around the house.
- **The sign** — each page's name in the site's other language hangs in the left margin as a huge outlined shop sign, and at night it is lit like Hong Kong neon.
- **The press** — the page is the paper that runs through a printing press: a pale flywheel and its rollers stand in the right margin and turn as one scrolls.
- **The newspaper** — the projects as a broadsheet whose pages are turned in 3D by a Dada hand, or by dragging the dog-eared corner.
- **Emblems** — one object for each project, cut out of a museum engraving and printed as large as a poster, with the story set round its outline: a spoon for Pour Rice, a knight for the chess game, a blindfolded bust for computer ethics. Each does the one thing it is for.
- **Changing pages** — a wall of old posters opens in the page's own shape, the destination's name is thrown onto it in cut-out letters, and the wall is ripped in two.

Everything respects `prefers-reduced-motion`, and the CV prints as a plain black-and-white document whatever state the animations are in.

## Technology

| Area | Packages |
|---|---|
| Framework | `next@16`, `react@19`, `typescript@7` |
| Styling | `tailwindcss@4`, `@tailwindcss/postcss` |
| Animation | `gsap@3.15`, `@gsap/react` (ScrollTrigger, Flip, DrawSVG, MotionPath, CustomEase, Draggable, Inertia) |
| 3D | `three` (the readymades, the lead type, the mobile and the opening, fetched beside the page and never in its way); CC0 models from [Poly Haven](https://polyhaven.com), credited in `public/models/CREDITS.txt` |
| Internationalisation | `next-intl` |
| Theming | `next-themes`; the icons are drawn for this site |
| Analytics | `@vercel/analytics`, `@vercel/speed-insights` |
| Testing | `vitest`, `@testing-library/react`, `fast-check`, `jsdom` |

## Development

```bash
npm install
npm run dev       # http://localhost:3000
npm test          # unit and data-integrity tests
npm run build     # production build (all pages statically generated)
npm run start
```

Content lives in typed, bilingual data modules under `src/lib/` (`profile.ts`, `education.ts`, `cv.ts`, `projects.ts`) and interface labels in `src/messages/`. See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for how the site is put together.

## Licence

MIT

---

[![Assisted by Claude Code](https://img.shields.io/badge/assisted_by-Claude-D97757?style=flat-square&logo=claude&logoColor=white)](https://claude.com/claude-code)
[![Assisted by OpenAI Codex](https://img.shields.io/badge/assisted_by-Codex-412991?style=flat-square&logo=openai&logoColor=white)](https://openai.com/codex)
[![Assisted by DeepSeek Harness](https://img.shields.io/badge/assisted_by-大肥魚-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://www.deepseek.com/harness)