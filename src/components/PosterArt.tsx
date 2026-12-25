import { createRandom } from '@/lib/text-fx';
import Label from './abstracts/Label';

// Turns a project id into a number, so that a project always gets the same poster.
function hash(seed: string) {
  let value = 2166136261;
  for (const character of seed) value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  return Math.abs(value);
}

// A Constructivist poster of sun, wedge and bands for a project with neither a video nor a poster of its own. Its shapes come
// from `seed` alone, so the server and the browser draw the same one. `label` says what it shows, and stays empty where the
// words around it already do; it is real text kept off the screen, as on the repository posters.
export default function PosterArt({ seed, label }: { seed: string; label: string }) {
  const random = createRandom(hash(seed));
  const sunX = 120 + random() * 60;
  const sunY = 80 + random() * 30;
  const angle = -30 + random() * 20;
  return (
    <>
      <svg viewBox="0 0 320 180" className="poster-art" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <rect width="320" height="180" className="poster-bg" />
        <circle cx={sunX + 60} cy={sunY} r={58 + random() * 12} className="poster-sun" />
        <g transform={`rotate(${angle} 160 90)`}>
          <rect x="-40" y="104" width="420" height="22" className="poster-band" />
          <rect x="-40" y="132" width="420" height="5" className="poster-band-thin" />
        </g>
        <polygon points={`0,180 ${90 + random() * 40},0 ${130 + random() * 40},0 40,180`} className="poster-wedge" />
        {Array.from({ length: 6 }, (_, index) => (
          <line key={index} x1={20 + index * 9} y1="22" x2={20 + index * 9} y2={34 + (index % 2) * 8} className="poster-tick" />
        ))}
        <Label x="300" y="166" textAnchor="end" className="poster-text">
          {seed.toUpperCase().slice(0, 12)}
        </Label>
      </svg>
      {label && <p className="sr-only">{label}</p>}
    </>
  );
}
