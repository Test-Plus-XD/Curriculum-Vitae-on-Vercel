'use client';

import { useRef } from 'react';
import { gsap, useGSAP, FULL_MOTION } from '@/lib/gsap';
import Cut from './Cut';
import { TramTicket } from './HongKong';

// Sent to the horse to set it rocking; `detail` is how far it should tip, in degrees.
export const KICK_EVENT = 'horse:kick';

/// The horse rolls on its rockers. They are an arc of a circle whose centre lies well above the picture, so rocking by an angle
/// means turning about that centre and moving sideways by the radius times the angle, exactly as a wheel would.
// The centre of that circle and its radius, as shares of the picture's width and height.
const CENTRE = '45.9% -55.8%';
const RADIUS = 0.8115;
// The rocking is a damped spring: one swing there and back takes a second and a half, and it dies away in about five.
const STIFFNESS = 17.5;
const DAMPING = 0.72;
// How far it must tip before the hoof is heard, and how many beats the paper holds at once.
const AUDIBLE = 2.4;
const BEATS = 8;

// "Dada" is what French children call a horse, and 達達 is how its hooves sound in Chinese. So whenever this one tips right over, the
// end that lands stamps a "da" on the paper. It holds a tram ticket in its teeth, which swings a little behind it. Decorative: it
// stands still under reduced motion, and its beats are painted, never written.
export default function RockingHorse({ beat }: { beat: string }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const body = root.querySelector<HTMLElement>('.horse-body')!;
      const ticket = root.querySelector<HTMLElement>('.horse-ticket')!;
      const beats = Array.from(root.querySelectorAll<HTMLElement>('.horse-beat'));
      const mm = gsap.matchMedia();

      mm.add(FULL_MOTION, () => {
        const { random } = gsap.utils;
        let angle = 0;
        let speed = 0;
        let swing = 0;
        let swingSpeed = 0;
        let running = false;
        let next = 0;
        let width = body.offsetWidth;
        // Whether it can be seen, and whether it ever could: it starts beyond the edge of the window and is kicked before it rides in.
        let visible = false;
        let arrived = false;
        gsap.set(body, { transformOrigin: CENTRE });

        // Prints one beat where the rocker has just come down: beside the head when it tips forward, beside the tail when back.
        const strike = (forward: boolean, force: number) => {
          const mark = beats[next % beats.length];
          next += 1;
          gsap.killTweensOf(mark);
          gsap
            .timeline()
            .set(mark, { left: `${forward ? random(-9, 4) : random(90, 101)}%`, top: `${random(52, 86)}%`, rotation: random(-24, 24), scale: 1.9, opacity: 0 })
            .to(mark, { scale: gsap.utils.mapRange(AUDIBLE, 9, 0.62, 1.12, force), opacity: 1, duration: 0.09, ease: 'power3.in' })
            .to(mark, { opacity: 0, duration: 0.9, ease: 'power1.in' }, '+=1.1');
        };

        const rock = (_time: number, milliseconds: number) => {
          const step = Math.min(0.034, milliseconds / 1000);
          const before = speed;
          speed += (-STIFFNESS * angle - DAMPING * speed) * step;
          angle += speed * step;
          // The ticket hangs from the teeth and lags behind the head.
          swingSpeed += (-42 * (swing + angle * 1.6) - 2.6 * swingSpeed) * step;
          swing += swingSpeed * step;
          gsap.set(body, { rotation: angle, x: ((RADIUS * angle * Math.PI) / 180) * width });
          gsap.set(ticket, { rotation: swing });
          if (before !== 0 && Math.sign(before) !== Math.sign(speed) && Math.abs(angle) > AUDIBLE) strike(angle < 0, Math.abs(angle));
          if (Math.abs(angle) < 0.04 && Math.abs(speed) < 0.3 && Math.abs(swing) < 0.2) {
            running = false;
            gsap.ticker.remove(rock);
          }
        };

        // Out of sight it stops at once and stands upright, so nobody's processor rocks a horse that nobody sees.
        const watched = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          arrived ||= visible;
          if (visible || !arrived || !running) return;
          running = false;
          angle = speed = swing = swingSpeed = 0;
          gsap.ticker.remove(rock);
          gsap.set(body, { rotation: 0, x: 0 });
          gsap.set(ticket, { rotation: 0 });
        });
        watched.observe(root);
        const measured = new ResizeObserver(() => {
          width = body.offsetWidth;
        });
        measured.observe(body);

        const kick = (event: Event) => {
          if (arrived && !visible) return;
          const force = (event as CustomEvent<number>).detail ?? 7;
          // Push it the way it is already going, or it would be stopped as often as started.
          const way = speed === 0 ? -1 : Math.sign(speed);
          speed = gsap.utils.clamp(-46, 46, speed + way * force * Math.sqrt(STIFFNESS));
          if (!running) {
            running = true;
            gsap.ticker.add(rock);
          }
        };
        const press = () => root.dispatchEvent(new CustomEvent(KICK_EVENT, { detail: 7 }));
        root.addEventListener(KICK_EVENT, kick);
        root.addEventListener('pointerdown', press);
        return () => {
          root.removeEventListener(KICK_EVENT, kick);
          root.removeEventListener('pointerdown', press);
          watched.disconnect();
          measured.disconnect();
          gsap.ticker.remove(rock);
          gsap.killTweensOf(beats);
        };
      });
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="horse" data-horse="" aria-hidden="true">
      <div className="horse-body">
        <Cut name="horse" eager />
        <div className="horse-ticket">
          <TramTicket />
        </div>
      </div>
      {Array.from({ length: BEATS }, (_, index) => (
        <span key={index} className="horse-beat" data-glyphs={beat} />
      ))}
    </div>
  );
}
