import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { gsap, prefersReducedMotion } from '@/lib/gsap';
import { PRESS_EVENT } from '@/components/collage/press';
import { cssFont, paint } from '../assets';
import type { Work } from './types';

// The character the sort carries: 字 is a written character and, in a printer's shop, the piece of type itself.
const CHARACTER = '字';
// The raised face is a stack of cut-outs, close enough together to read as solid metal.
const LAYERS = 16;
const FACE_HEIGHT = 0.15;
// How it rests: the face tipped towards the reader, turned enough to show two sides of the body.
const REST_PITCH = 0.86;
const REST_YAW = 0.52;
// How much higher it stands while it turns over. Its body swings down then, and would be cut off at the edge of the canvas.
const LIFT = 0.36;

// A piece of Hong Kong lead type, mirrored as type is, so that it prints the right way round. It is built from a block, a
// nick and a face cut from the page's own Ming headline font. It falls onto the page from above the window and makes one impression
// by itself; after that a click turns it face down, presses it and lifts it again.
export const sort: Work = async (stage) => {
  const family = cssFont('--ff-title-zh', 'serif');
  await Promise.race([
    document.fonts.load(`900 200px ${family}`, CHARACTER).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
  const cutout = paint(512, 512, (context, width, height) => {
    context.fillStyle = '#000';
    context.fillRect(0, 0, width, height);
    context.translate(width, 0);
    context.scale(-1, 1);
    context.fillStyle = '#fff';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `900 ${height * 0.93}px ${family}`;
    context.fillText(CHARACTER, width / 2, height * 0.53);
  });

  const lead = new MeshStandardMaterial({ color: '#9b958c', metalness: 0.45, roughness: 0.5 });
  const nickMetal = new MeshStandardMaterial({ color: '#2a2521', metalness: 0.2, roughness: 0.8 });
  const faceMetal = new MeshStandardMaterial({ color: '#8a847b', metalness: 0.45, roughness: 0.5, alphaMap: cutout, alphaTest: 0.5 });
  const inked = new MeshStandardMaterial({ color: '#0d0a08', metalness: 0.1, roughness: 0.55, alphaMap: cutout, alphaTest: 0.5 });

  const rig = new Group();
  const turn = new Group();
  rig.add(turn);
  stage.root.add(rig);

  const body = new Mesh(new BoxGeometry(1, 2.1, 1), lead);
  body.position.y = -1.05;
  turn.add(body);
  // The nick: a groove in one side, which tells the compositor's thumb which way up the type is.
  for (const depth of [-1.42, -1.62]) {
    const nick = new Mesh(new BoxGeometry(1.012, 0.075, 0.03), nickMetal);
    nick.position.set(0, depth, 0.5);
    turn.add(nick);
  }
  const sheet = new PlaneGeometry(0.98, 0.98);
  for (let layer = 0; layer < LAYERS; layer += 1) {
    const top = layer === LAYERS - 1;
    const slice = new Mesh(sheet, top ? inked : faceMetal);
    slice.rotation.x = -Math.PI / 2;
    slice.position.y = 0.004 + (layer / (LAYERS - 1)) * FACE_HEIGHT;
    turn.add(slice);
  }
  turn.position.y = 0.62;
  rig.rotation.x = REST_PITCH;
  turn.rotation.y = REST_YAW;

  stage.camera.position.set(0, 0, 5.9);
  stage.camera.lookAt(0, 0, 0);

  return () => {
    const look = { x: 0, y: 0 };
    const idle = { amount: 1 };
    const lookX = gsap.quickTo(look, 'x', { duration: 0.9, ease: 'power3' });
    const lookY = gsap.quickTo(look, 'y', { duration: 0.9, ease: 'power3' });
    const emit = () => void stage.renderer.domElement.dispatchEvent(new CustomEvent(PRESS_EVENT, { bubbles: true }));

    // One impression: up and over until only the foot shows, down hard, a moment's weight, and back.
    const press = () =>
      gsap
        .timeline()
        .to(idle, { amount: 0, duration: 0.25, ease: 'power1.out' }, 0)
        .to(rig.rotation, { x: -Math.PI / 2, duration: 0.42, ease: 'power2.inOut' }, 0)
        .to(turn.rotation, { y: 0, duration: 0.42, ease: 'power2.inOut' }, 0)
        .to(rig.position, { y: LIFT, duration: 0.2, ease: 'power2.out' }, 0)
        .to(rig.scale, { x: 1.1, y: 1.1, z: 1.1, duration: 0.36, ease: 'power2.out' }, 0)
        .to(rig.position, { y: 0, duration: 0.19, ease: 'power2.in' }, 0.3)
        .to(rig.scale, { x: 0.94, y: 0.94, z: 0.94, duration: 0.13, ease: 'power4.in' }, 0.36)
        .add(emit, 0.49)
        .to(rig.position, { y: LIFT, duration: 0.22, ease: 'power2.out' }, 0.61)
        .to(rig.scale, { x: 1.05, y: 1.05, z: 1.05, duration: 0.15, ease: 'power2.out' }, 0.61)
        .to(rig.rotation, { x: REST_PITCH, duration: 0.6, ease: 'back.out(1.5)' }, 0.66)
        .to(turn.rotation, { y: REST_YAW, duration: 0.6, ease: 'power3.out' }, 0.66)
        .to(rig.scale, { x: 1, y: 1, z: 1, duration: 0.4, ease: 'power2.out' }, 0.76)
        .to(idle, { amount: 1, duration: 0.8 }, 0.76)
        .to(rig.position, { y: 0, duration: 0.45, ease: 'power2.inOut' }, 0.9);

    // It falls with its whole canvas, because nothing can be drawn beyond the edge of one.
    const picture = stage.renderer.domElement;
    const height = Math.max(picture.getBoundingClientRect().bottom, window.innerHeight * 0.3) + 40;
    const intro = gsap.timeline({ paused: true });
    intro
      .from(picture, { y: -height, duration: 0.55, ease: 'power1.in' })
      .from(turn.rotation, { y: 5.4, duration: 0.8, ease: 'power2.out' }, 0)
      .to(rig.position, { y: 0.16, duration: 0.12, yoyo: true, repeat: 1, ease: 'power2.out' }, 0.55)
      .add(press(), 1);
    let pressing: gsap.core.Timeline | null = null;

    return {
      intro,
      update(time) {
        rig.position.x = Math.sin(time * 0.5) * 0.02 * idle.amount;
        stage.root.rotation.y = (Math.sin(time * 0.37) * 0.2 + look.x * 0.35) * idle.amount;
        stage.root.rotation.x = (Math.sin(time * 0.29) * 0.05 - look.y * 0.18) * idle.amount;
      },
      look(x, y) {
        lookX(x);
        lookY(y);
      },
      act() {
        if (prefersReducedMotion()) {
          emit();
          return;
        }
        if (intro.isActive() || pressing?.isActive()) return;
        pressing = press();
      },
    };
  };
};
