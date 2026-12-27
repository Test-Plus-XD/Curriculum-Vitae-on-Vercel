import { gsap } from '@/lib/gsap';
import { LABELS } from './labels';
import { READABLE, STRAIGHT, tableView, transformFor, type Collage, type Frame, type Passage, type Poster, type View } from './layout';
import { RECOIL, recoil } from './recoil';
import { clipPathFor, pointAt, ribbonGeometry, sampleCurve, tearOffsets, type Pt } from './ribbon';
import type { Cast, OpeningSet, Views } from './set';

export { LABELS };

// The prints of the head and the hand, for whoever cannot have the solid ones.
const PRINTS = { bust: '/images/press/hausmann.webp', print: '/images/opening/hand.webp' } as const;
// How far the giant letters stand before the slab with the head, and the front row of houses before the hand, in units of the layout.
const BEFORE = 300;
const FRONT = 90;

export interface OpeningEnv {
  root: HTMLElement;
  frame: Frame;
  poster: Poster;
  passage: Passage;
  collage: Collage;
  // The solid things, as soon as they are there.
  set: () => OpeningSet | null;
  // Called once, shortly before the window opens: the page beneath may start its entrances.
  onReveal: () => void;
  // Called when the window has covered the screen.
  onEnd: () => void;
}

export interface Opening {
  master: gsap.core.Timeline;
  // Draws everything as it stands at this moment, for a sequence that is held.
  draw: () => void;
}

// The opening's master timeline: one paused timeline of five seconds with labels. The first second is a flat print: four shapes from cut to cut, and
// then a poster with the name. A pen strikes it, the lamp goes on, and flat ink turns into solid things that throw shadows on creased paper. The sheet
// tips back, the camera whips along a black slab, where a head looks out behind giant letters, and on to Kwun Tong, where a hand rises and tears
// Sputnik out of the sun. It flies off, with a ribbon that opens a window onto the site.
//
// The timeline moves the paper by itself. For the solid things it only says from where they are looked at and what the time is; the set works out the
// rest (set.ts). Whether paper or solid things are seen is settled at the beginning of each scene, so nothing ever changes places in view.
export function buildOpening({ root, frame, poster, passage, collage, set, onReveal, onEnd }: OpeningEnv): Opening {
  const beats = LABELS;
  const { unit, tall } = frame;
  const one = <T extends Element = HTMLElement>(name: string) => root.querySelector<T>(`[data-op="${name}"]`)!;
  const all = <T extends Element = HTMLElement>(name: string) => Array.from(root.querySelectorAll<T>(`[data-op="${name}"]`));
  const sheet = (name: string) => Array.from(root.querySelectorAll<HTMLElement>(`[data-sheet="${name}"]`));
  const [sheetA, slab, lettering, sheetB, front] = ['a', 'slab', 'lettering', 'b', 'front'].map(sheet);
  const [wide, high] = [frame.width * unit, frame.height * unit];
  const cast: Cast = { instrument: false, head: false, hand: false };

  const master = gsap.timeline({ paused: true, defaults: { ease: 'soviet', duration: 0.3 } });
  Object.entries(beats).forEach(([name, at]) => master.addLabel(name, at));
  const show = (targets: gsap.TweenTarget, at: number) => master.set(targets, { autoAlpha: 1 }, at);
  const hide = (targets: gsap.TweenTarget, at: number) => master.set(targets, { autoAlpha: 0 }, at);

  // ---------------------------------------------------------------- the camera
  // The three sheets lie on one strip. The camera goes along it, and sees each sheet from an angle of its own.
  const camera = { at: 0 };
  const length = tall ? frame.height : frame.width;
  const views: Views = {
    poster: { ...STRAIGHT },
    head: { ...STRAIGHT, roll: tall ? 2 : 5, ...(tall ? { pitch: -9 } : { yaw: 12 }) },
    collage: { ...STRAIGHT, roll: tall ? 0 : -5, yaw: tall ? 5 : 9 },
  };
  const seen = (view: View, place: number): View => (tall ? { ...view, y: view.y + place - camera.at } : { ...view, x: view.x + place - camera.at });
  master
    // The blow shakes the table, on which nothing had moved before.
    .to(views.poster, { zoom: 1.035, y: 9, roll: 0.7, duration: 0.05, ease: 'power2.out' }, beats.build)
    .to(views.poster, { zoom: 1, y: 0, roll: 0, duration: 0.11, ease: 'power2.out' }, beats.build + 0.05)
    .to(views.poster, { ...tableView(frame, poster), duration: beats.whip - beats.turn, ease: 'sine.inOut' }, beats.turn)
    .to(views.poster, { roll: tall ? 0 : -8, duration: beats.head - beats.whip, ease: 'power2.in' }, beats.whip)
    .to(camera, { at: passage.stop, duration: beats.head - beats.whip + 0.1, ease: 'power3.inOut' }, beats.whip)
    .to(views.head, { roll: tall ? -1 : -1.5, yaw: tall ? 0 : -5, pitch: tall ? 3 : 0, duration: beats.leave - beats.whip, ease: 'power3.out' }, beats.whip)
    .to(camera, { at: passage.stop + length * (tall ? 0.024 : 0.05), duration: beats.leave - beats.head - 0.1, ease: 'none' }, beats.head + 0.1)
    .to(views.head, { roll: tall ? 0 : -8, yaw: tall ? 0 : -12, duration: beats.hand - beats.leave, ease: 'power2.in' }, beats.leave)
    .to(camera, { at: passage.end, duration: beats.hand - beats.leave + 0.16, ease: 'power3.inOut' }, beats.leave)
    .to(views.collage, { roll: 0, duration: 0.36, ease: 'power3.out' }, beats.leave + 0.1)
    .to(views.collage, { yaw: tall ? -3 : -5, pitch: -2, zoom: 1.07, duration: beats.end - beats.leave - 0.1, ease: 'sine.inOut' }, beats.leave + 0.1)
    // The sheet gives a jerk when it tears.
    .to(views.collage, { y: 12, duration: 0.05, ease: 'power2.out' }, beats.pull)
    .to(views.collage, { y: 0, duration: 0.2, ease: 'power2.out' }, beats.pull + 0.05);

  // ---------------------------------------------------------------- the first second: circle, line, triangle, square
  const growth = poster.ring / 236;
  // Cuts to a shape, which goes on moving for as long as it is seen.
  const cut = (name: string, at: number, until: number, from: gsap.TweenVars, to: gsap.TweenVars) => {
    show(one(name), at);
    master.fromTo(one(name), { transformOrigin: '50% 50%', ...from }, { ...to, duration: until - at, ease: 'power2.out' }, at);
    hide(one(name), until);
  };
  const [disc, line, triangle, square, over] = [0, 1, 2, 3, 4].map((beat) => beats.alphabet + ((beats.poster - beats.alphabet) / 4) * beat);
  // The circle has been in the page since it was opened (`.op-first`), and begins to move from there.
  hide(one('first'), disc);
  cut('disc', disc, line, { scale: 0.86 }, { scale: 1.03 });
  cut('dot', disc, line, { x: 420 * growth, y: -250 * growth }, { x: 214 * growth, y: -128 * growth });
  cut('line', line, triangle, { rotation: -12 }, { rotation: 4 });
  cut('bead', line, triangle, { x: -400 * growth, y: 20 * growth }, { x: -196 * growth, y: -86 * growth });
  cut('triangle', triangle, square, { rotation: -18, scale: 0.88 }, { rotation: 5, scale: 1.02 });
  cut('square', square, over, { rotation: -24, scale: 0.9 }, { rotation: 4, scale: 1 });

  // ---------------------------------------------------------------- the poster, still flat
  const wedge = one('wedge');
  const blow = beats.build;
  show([one('flat'), one('bar')], beats.poster);
  master
    .fromTo(one('flat-ball'), { svgOrigin: '0 0', scale: 2.1 }, { scale: 1, duration: 0.18, ease: 'power3.out' }, beats.poster)
    .fromTo(one('flat-ring'), { svgOrigin: '0 0', scale: 1.7, rotation: -210 }, { scale: 1, rotation: 0, duration: 0.28, ease: 'power3.out' }, beats.poster)
    .fromTo(all('flat-hoop'), { svgOrigin: '0 0', scale: 0 }, { scale: 1, duration: 0.2, ease: 'back.out(1.7)', stagger: 0.03 }, beats.poster + 0.02)
    .fromTo(one('bar'), { x: -frame.width }, { x: 0, duration: 0.22, ease: 'expo.out' }, beats.poster);
  show(one('slug'), beats.poster + 0.08);
  master.fromTo(one('slug'), { x: (poster.slug.anchor === 'end' ? 260 : -260) * unit }, { x: 0, duration: 0.2, ease: 'expo.out' }, beats.poster + 0.08);

  // Letters differ in width, and chance picks some of the words, so whatever has to fill its place is measured: the lines of the name are as wide as the
  // place and together no higher than that allows; the rows before the head are as wide as they may be without covering its eyes, and close together;
  // and what the two strips beside the sun say ends above the houses.
  const { name } = poster;
  const lines = all('row');
  const rows = all('giant');
  const [sign, label] = [one('sign'), one('label')];
  // How large the label can be if it says this, in units of the layout. Its type is 100 pixels high while it is measured.
  const typeFor = (words: string) => {
    label.dataset.glyphs = words;
    return Math.min(collage.label.size, (collage.label.room * 100) / label.offsetHeight);
  };
  const fit = () => {
    label.parentElement!.hidden = false;
    gsap.set([...lines, ...rows, sign, label], { fontSize: 100 });
    const sizes = lines.map((row) => (name.width * unit) / row.offsetWidth);
    const pile = lines.reduce((sum, row, index) => sum + row.offsetHeight * sizes[index], 0);
    const { width, height, y } = passage.letters;
    // How tall a letter is, as a share of the size of its type.
    const heights = rows.map((row) => (row.classList.contains('is-han') ? 0.92 : 0.72));
    const types = rows.map((row, index) => Math.min((width * unit * 100) / row.offsetWidth, (height * unit) / heights[index]));
    const length = sign.offsetHeight;
    gsap.set(lines, { fontSize: (index: number) => 100 * sizes[index] * Math.min(1, (name.height * unit) / pile) });
    let top = y * unit - (types[0] * heights[0]) / 2;
    rows.forEach((row, index) => {
      const tallness = types[index] * heights[index];
      gsap.set(row, { fontSize: types[index], top: top + tallness / 2 });
      // Some Cyrillic letters stand on feet, which reach below the line.
      top += tallness + 34 * unit + (/[ДЦ]/.test(row.dataset.glyphs!) ? types[index] * 0.13 : 0);
    });
    gsap.set(sign, { fontSize: Math.min(collage.title.size * unit, (collage.title.room * unit * 100) / length) });
    // The label says whose page this is, and what it is as well if that does not make it small.
    let type = typeFor(label.dataset.long!);
    if (type < collage.label.size * 0.7 || type * unit < READABLE - 0.1) type = typeFor(label.dataset.short!);
    gsap.set(label, { fontSize: type * unit });
    label.parentElement!.hidden = type * unit < READABLE - 0.1;
  };
  fit();
  // Once more when the typefaces have come, if they are late.
  document.fonts.ready.then(fit);
  const letters = all('letter');
  const own = (key: 'turn' | 'size', times = 1) => (_index: number, letter: HTMLElement) => Number(letter.dataset[key]) * times;
  gsap.set(letters, { opacity: 0 });
  const spread = { amount: 0.12, from: 'center' } as const;
  master
    .to(letters, { opacity: 1, duration: 0.001, stagger: spread }, beats.poster + 0.03)
    .fromTo(
      letters,
      { y: (index: number) => (index % 2 ? -110 : 90) * unit, rotation: (index: number) => (index % 3 ? 34 : -46), scale: 1.7 },
      { y: 0, rotation: own('turn'), scale: own('size'), duration: 0.17, ease: 'back.out(1.5)', stagger: spread },
      beats.poster + 0.03,
    );

  // ---------------------------------------------------------------- the pen strikes, the lamp goes on, and ink becomes solid
  show(wedge, beats.strike);
  master
    .fromTo(wedge, { x: -Math.hypot(poster.ball.x, poster.ball.y) }, { x: 0, duration: blow - beats.strike, ease: 'power1.in' }, beats.strike)
    .to(wedge, { x: -poster.ball.r, duration: RECOIL, ease: recoil }, blow)
    // From here on either the set plays, or paper stands in for it.
    .call(() => {
      cast.instrument = set() !== null;
      root.dataset.scene = cast.instrument ? 'solid' : 'paper';
      gsap.set([one('flat'), one('nib')], { autoAlpha: cast.instrument ? 0 : 1 });
      if (!cast.instrument) gsap.fromTo(one('flat'), { svgOrigin: '0 0', scale: 0.9 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' });
    }, undefined, blow);
  const lamp = one('lamp');
  const paper = one('paper');
  // Both are there from the beginning, too faint to be seen, so that the browser has painted them when they are due.
  gsap.set([paper, lamp], { autoAlpha: 0.001 });
  gsap.set(lamp, { xPercent: -9, yPercent: -9 });
  master
    .set(paper, { opacity: 1 }, blow)
    .to(lamp, { opacity: 1, duration: 0.22, ease: 'power1.in' }, blow)
    .to(lamp, { xPercent: 6, yPercent: 0, scale: 1.1, duration: beats.whip - blow, ease: 'sine.inOut' }, blow)
    // The letters leap with the table.
    .to(letters, { y: (index: number) => -(10 + (index % 3) * 9) * unit, rotation: own('turn', -1.4), duration: 0.07, ease: 'power2.out' }, blow)
    .to(letters, { y: 0, rotation: own('turn'), duration: 0.12, ease: 'power2.in' }, blow + 0.07)
    // Then the name tears loose, and the scraps fly past the camera.
    .to(
      letters,
      {
        x: (index: number) => (tall ? Math.sin(index * 2.4) * 260 : (index - letters.length / 2) * 34 + 180) * unit,
        y: (index: number) => (tall ? -240 - (index % 4) * 90 : -120 - Math.sin(index * 1.9) * 190) * unit,
        rotation: (index: number) => (index % 2 ? 1 : -1) * (50 + ((index * 37) % 90)),
        scale: (index: number) => 1.35 + (index % 3) * 0.4,
        duration: 0.32,
        ease: 'power2.in',
        stagger: { amount: 0.06, from: 'end' },
      },
      beats.scatter,
    );

  // ---------------------------------------------------------------- past the head
  // Slab, letters and collage are shown while they still lie beyond the window, so that they are painted before they are due.
  show([...slab, ...lettering], beats.turn);
  show([...sheetB, ...front], beats.head);
  hide([...sheetA], beats.head + 0.1);
  hide([...slab, ...lettering], beats.hand + 0.16);
  // Whoever has not arrived by the time the sheet tips back is sent for as a print; which of the two is seen is settled when the scene begins.
  const settle = (who: 'head' | 'hand', stand: HTMLImageElement, at: number, without?: () => void) =>
    master
      .call(() => {
        if (!set()?.here()[who]) stand.src = PRINTS[stand.dataset.op as keyof typeof PRINTS];
      }, undefined, beats.turn)
      .call(() => {
        cast[who] = !!set()?.here()[who];
        if (cast[who]) return;
        gsap.set(stand, { autoAlpha: 1 });
        without?.();
      }, undefined, at);
  settle('head', one<HTMLImageElement>('bust'), beats.whip);

  // ---------------------------------------------------------------- Kwun Tong
  master
    .to(lamp, { opacity: 0.6, xPercent: 0, scale: 1, duration: 0.2 }, beats.head)
    .fromTo(one('sun'), { y: collage.sun.r * 1.5, scale: 0.86, transformOrigin: '50% 50%' }, { y: 0, scale: 1, duration: 0.6, ease: 'expo.out' }, beats.leave + 0.12)
    .fromTo(one('train'), { x: 330 }, { x: 40, duration: beats.end - beats.leave, ease: 'none' }, beats.leave)
    // Decode the page's pictures while the collage holds, so that none of them does it on the frame in which the window first shows it.
    .call(() => {
      document.querySelectorAll<HTMLImageElement>('main img').forEach((picture) => {
        const { top, bottom } = picture.getBoundingClientRect();
        if (bottom > 0 && top < window.innerHeight * 1.2 && picture.complete) picture.decode().catch(() => {});
      });
    }, undefined, beats.hand + 0.2);
  // The paper is dragged along until it tears, and then springs back.
  gsap.set([one('hole'), one('crack')], { svgOrigin: '0 0' });
  show(one('crack'), beats.pull - 0.09);
  show(one('hole'), beats.pull);
  master
    .fromTo(one('crack'), { scale: 0.5 }, { scale: 1, duration: 0.09, ease: 'power2.in' }, beats.pull - 0.09)
    .to(one('sun'), { scale: 1.03, duration: 0.09, ease: 'power2.in' }, beats.pull - 0.09)
    .to(one('sun'), { scale: 1, duration: 0.45, ease: 'elastic.out(1, 0.4)' }, beats.pull)
    .fromTo(one('hole'), { scale: 0.4 }, { scale: 1, duration: 0.24, ease: 'back.out(2.2)' }, beats.pull);
  // Where there is no solid hand, its print does the same with a printed Sputnik.
  const print = one<HTMLImageElement>('print');
  const sputnik = one<SVGSVGElement>('sputnik');
  const [stuck, shown] = [collage.hole, collage.world].map(({ x, y }): Pt => ({ x: x * unit, y: y * unit }));
  settle('hand', print, beats.leave + 0.08, () => gsap.set(sputnik, { autoAlpha: 1 }));
  const catching = { duration: 0.36, ease: 'back.out(1.9)' } as const;
  gsap.set(print, { xPercent: -50, yPercent: -16 });
  master
    .fromTo(print, { x: stuck.x - shown.x, y: stuck.y - shown.y + high }, { y: stuck.y - shown.y, duration: beats.pull - beats.hand - 0.1, ease: 'expo.out' }, beats.hand)
    .to(print, { x: 0, y: 0, ...catching }, beats.pull)
    .fromTo(sputnik, { ...stuck, rotation: 90 }, { ...shown, rotation: 90, ...catching }, beats.pull)
    .fromTo(one('rods'), { svgOrigin: '0 0', scale: 0 }, { scale: 1, ...catching }, beats.pull + 0.06);

  // ---------------------------------------------------------------- the ball flies off, and its ribbon is a window
  const [rimA, rimB] = [one<SVGPathElement>('rim-a'), one<SVGPathElement>('rim-b')];
  one<SVGSVGElement>('rim').setAttribute('viewBox', `0 0 ${wide} ${high}`);
  const ribbon = { head: 0, open: 0, phase: 0 };
  const flightWidth = Math.max(34, Math.min(wide, high) * 0.075);
  let centre: Pt[] = [];
  let tear: number[] = [];
  let focus: Pt = { x: 0, y: 0 };
  let toCentre = (_share: number): Pt => focus;
  const place = (at: Pt, angle: number) => gsap.set(sputnik, { x: at.x, y: at.y, rotation: (angle * 180) / Math.PI });

  master
    .call(() => {
      const from = (cast.hand && set()?.seat()) || shown;
      // Up and away to the left, round in a wide hook, and out along the bottom past the hand.
      centre = sampleCurve(
        [
          from,
          { x: from.x - wide * 0.12, y: Math.max(high * 0.06, from.y - high * 0.18) },
          { x: wide * (tall ? 0.24 : 0.3), y: high * 0.11 },
          { x: wide * (tall ? 0.1 : 0.14), y: high * 0.46 },
          { x: wide * 0.34, y: high * 0.8 },
          { x: wide * 0.74, y: high * 0.91 },
          { x: wide * 1.12, y: high * 0.76 },
        ],
        120,
      );
      tear = tearOffsets(centre.length, 1957, 9);
      focus = pointAt(centre, 0.42);
      toCentre = gsap.utils.interpolate({ x: focus.x, y: focus.y }, { x: wide / 2, y: high / 2 });
    }, undefined, beats.launch)
    .to(ribbon, { head: 0.62, duration: beats.window - beats.launch, ease: 'power1.in' }, beats.launch)
    .to(ribbon, { phase: 2.2, duration: beats.end - beats.launch, ease: 'none' }, beats.launch)
    .to(sputnik, { scale: 0.5, duration: 0.3 }, beats.launch)
    .call(onReveal, undefined, beats.reveal)
    .to(ribbon, { head: 1, duration: beats.end - beats.window, ease: 'power1.inOut' }, beats.window)
    .to(ribbon, { open: 1, duration: beats.end - beats.window, ease: 'power1.in' }, beats.window)
    // A last fade, in case a corner of the screen is still papered over.
    .to(root, { opacity: 0, duration: 0.12, ease: 'none' }, beats.end - 0.12)
    .call(onEnd, undefined, beats.end);

  const drawRibbon = () => {
    const { open } = ribbon;
    const drawn = ribbonGeometry(centre, {
      head: ribbon.head,
      width: (share) => (flightWidth + open * open * flightWidth * 3) * Math.sin(Math.PI * Math.min(1, 0.06 + share * 0.94)) ** 0.6,
      // The paper untwists as the camera moves in, so the window has no edge-on knots left to hide behind.
      twist: (share) => Math.max(0, 1 - open * 3) * (share * 2.2 + ribbon.phase) * Math.PI,
      rim: Math.max(7, flightWidth * 0.14),
      tear,
      focus,
      to: toCentre(Math.min(1, open * 1.6)),
      scale: 1 + open ** 1.2 * 15,
    });
    root.style.clipPath = drawn.hole ? clipPathFor(wide, high, drawn.hole) : '';
    rimA.setAttribute('d', drawn.faceA);
    rimB.setAttribute('d', drawn.faceB);
    const head = pointAt(centre, ribbon.head);
    if (cast.hand) set()?.fly(head, head.angle);
    else place(head, head.angle);
  };

  // Everything that has to happen in the same frame, after the timeline has moved all its parts.
  const draw = () => {
    const now = master.time();
    const depth = now < blow ? 'flat' : 'deep';
    if (root.dataset.depth !== depth) root.dataset.depth = depth;
    if (depth === 'flat') return;
    const looks = { poster: seen(views.poster, 0), head: seen(views.head, passage.stop), collage: seen(views.collage, passage.end) };
    const lay = (parts: HTMLElement[], view: View, rise = 0) => {
      const transform = transformFor(frame, view, rise);
      parts.forEach((part) => (part.style.transform = transform));
    };
    lay(sheetA, looks.poster);
    lay(slab, looks.head);
    lay(lettering, looks.head, BEFORE);
    lay(sheetB, looks.collage);
    lay(front, looks.collage, collage.rise + FRONT);
    if (centre.length && now >= beats.launch) drawRibbon();
    const things = set();
    if (!things) return;
    things.update(now, looks, cast);
    things.render();
  };
  master.eventCallback('onUpdate', draw);
  return { master, draw };
}
