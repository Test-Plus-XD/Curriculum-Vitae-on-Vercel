'use client';

import { useRef } from 'react';
import { gsap, useGSAP, ScrollTrigger, prefersReducedMotion } from '@/lib/gsap';
import Label, { useDrawn } from './abstracts/Label';

// One body of the system. `sub` is the smaller line beneath its name, and `primary` marks the main client app.
interface Body {
  label: string;
  sub?: string;
  primary?: boolean;
}

// A place on the drawing, in viewBox units.
interface Point {
  x: number;
  y: number;
}

const CENTRE_X = 300;
const CENTRE_Y = 210;
const OUTER = { radiusX: 250, radiusY: 118 };
const INNER = { radiusX: 118, radiusY: 54 };
// Where the bodies stand when the diagram appears, in radians, and for good under reduced motion.
const START_ANGLE = -0.6;

// How far apart two bodies are.
const distance = (from: Point, to: Point) => Math.hypot(from.x - to.x, from.y - to.y);

// Pour Rice's architecture as an orbital system: Firebase at the core, the Vercel API and the Socket.IO server on Railway on
// the inner orbit, and the three client apps on the outer one. Bodies on the far side of an orbit dim and shrink for depth, and
// data packets travel along the links. It stops while it is off screen.
// It is decoration, hidden from assistive technology and drawn with `Label`s, because the platform list beside it gives the same
// facts as text. Everything is placed and set moving only once those labels are there.
export default function OrbitDiagram({ clients, services, core }: { clients: Body[]; services: Body[]; core: string }) {
  const drawn = useDrawn();
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const svg = root.current;
      if (!drawn || !svg) return;
      const select = gsap.utils.selector(svg);
      const outer = Array.from(svg.querySelectorAll<SVGGElement>('[data-outer]'));
      const inner = Array.from(svg.querySelectorAll<SVGGElement>('[data-inner]'));
      const links = Array.from(svg.querySelectorAll<SVGLineElement>('[data-link]'));
      const packets = Array.from(svg.querySelectorAll<SVGCircleElement>('[data-packet]'));
      const state = { angle: START_ANGLE, travel: 0 };

      // Spreads bodies evenly round an orbit and returns where they are. `direction` is 1 or -1.
      const putOnOrbit = (bodies: SVGGElement[], orbit: typeof OUTER, turned: number, direction: number): Point[] =>
        bodies.map((body, index) => {
          const angle = turned * direction + (index / bodies.length) * Math.PI * 2;
          const x = CENTRE_X + Math.cos(angle) * orbit.radiusX;
          const y = CENTRE_Y + Math.sin(angle) * orbit.radiusY;
          // From 0 on the far side to 1 on the near side.
          const depth = (Math.sin(angle) + 1) / 2;
          body.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.78 + depth * 0.32).toFixed(3)})`);
          body.style.opacity = String(0.5 + depth * 0.5);
          return { x, y };
        });

      // Draws one moment of the system: the bodies, a link from each client to its nearest service and from each service to the
      // core, and a packet on every link.
      const place = () => {
        const clientPoints = putOnOrbit(outer, OUTER, state.angle, 1);
        const servicePoints = putOnOrbit(inner, INNER, state.angle * 1.7, -1);
        const ends = [
          ...clientPoints.map((client) => ({
            from: client,
            to: servicePoints.reduce((nearest, service) => (distance(service, client) < distance(nearest, client) ? service : nearest)),
          })),
          ...servicePoints.map((service) => ({ from: service, to: { x: CENTRE_X, y: CENTRE_Y } })),
        ];
        ends.forEach(({ from, to }, index) => {
          const line = links[index];
          if (!line) return;
          line.setAttribute('x1', from.x.toFixed(1));
          line.setAttribute('y1', from.y.toFixed(1));
          line.setAttribute('x2', to.x.toFixed(1));
          line.setAttribute('y2', to.y.toFixed(1));
          const packet = packets[index];
          if (!packet) return;
          const travelled = (state.travel + index * 0.37) % 1;
          const along = index % 2 === 0 ? travelled : 1 - travelled;
          packet.setAttribute('cx', (from.x + (to.x - from.x) * along).toFixed(1));
          packet.setAttribute('cy', (from.y + (to.y - from.y) * along).toFixed(1));
        });
      };

      place();
      if (prefersReducedMotion()) return;

      const spin = gsap.to(state, { angle: '+=' + Math.PI * 2, duration: 60, repeat: -1, ease: 'none', onUpdate: place, paused: true });
      const flow = gsap.to(state, { travel: 1, duration: 2.4, repeat: -1, ease: 'none', paused: true });
      gsap.from(select('[data-ring]'), { drawSVG: '0%', duration: 1.8, ease: 'expo.inOut', stagger: 0.2, scrollTrigger: { trigger: svg, start: 'top 85%', once: true } });
      gsap.from(select('[data-core]'), { scale: 0, transformOrigin: '50% 50%', duration: 1.2, ease: 'back.out(1.8)', scrollTrigger: { trigger: svg, start: 'top 85%', once: true } });
      ScrollTrigger.create({
        trigger: svg,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => {
          spin.paused(!self.isActive);
          flow.paused(!self.isActive);
        },
      });
    },
    { scope: root, dependencies: [drawn] },
  );

  const linkCount = clients.length + services.length;

  return (
    <svg ref={root} className="orbit-diagram" viewBox="0 0 600 420" aria-hidden="true">
      <ellipse cx={CENTRE_X} cy={CENTRE_Y} rx={OUTER.radiusX} ry={OUTER.radiusY} className="orbit-ring" data-ring="" />
      <ellipse cx={CENTRE_X} cy={CENTRE_Y} rx={INNER.radiusX} ry={INNER.radiusY} className="orbit-ring orbit-ring-inner" />
      {Array.from({ length: linkCount }, (_, index) => (
        <line key={index} data-link="" className="orbit-link" />
      ))}
      {Array.from({ length: linkCount }, (_, index) => (
        <circle key={index} data-packet="" r="3" className="orbit-packet" />
      ))}
      <g data-core="" transform={`translate(${CENTRE_X} ${CENTRE_Y})`}>
        <circle r="40" className="orbit-core" />
        <circle r="48" className="orbit-core-ring" />
        <Label y="5" textAnchor="middle" className="orbit-core-label">
          {core}
        </Label>
      </g>
      {services.map((service) => (
        <g key={service.label} data-inner="">
          <rect x="-11" y="-11" width="22" height="22" transform="rotate(45)" className="orbit-service" />
          <Label y="32" textAnchor="middle" className="orbit-label">
            {service.label}
          </Label>
        </g>
      ))}
      {clients.map((client) => (
        <g key={client.label} data-outer="">
          <circle r={client.primary ? 17 : 13} className={client.primary ? 'orbit-client orbit-client-primary' : 'orbit-client'} />
          <Label y={client.primary ? 38 : 34} textAnchor="middle" className="orbit-label">
            {client.label}
          </Label>
          {client.sub && (
            <Label y={client.primary ? 52 : 48} textAnchor="middle" className="orbit-sub">
              {client.sub}
            </Label>
          )}
        </g>
      ))}
    </svg>
  );
}
