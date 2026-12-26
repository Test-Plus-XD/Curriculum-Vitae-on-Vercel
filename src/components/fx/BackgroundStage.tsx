'use client';

import { useEffect, useState } from 'react';
import { usePathname } from '@/i18n/navigation';
import CosmosCanvas from './CosmosCanvas';
import InkMisregistration from './InkMisregistration';
import MarginSign from './MarginSign';
import PageShape from './PageShape';
import PressLamp from './PressLamp';
import RotaryPress from './RotaryPress';

// One corner of the press sheet: a registration cross and its ring.
function RegistrationMark({ corner }: { corner: 'tl' | 'tr' | 'bl' | 'br' }) {
  return (
    <svg className={`bg-reg bg-reg-${corner}`} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="9.5" />
      <path d="M20 1v11M20 28v11M1 20h11M28 20h11" />
    </svg>
  );
}

// Fixed, decorative layers behind every page. The CV lies on old paper: a folded sheet with two faint halftone screens just out of
// register, the corner marks, a reading lamp and grain. Every other page has a clean sheet (`data-ground`), with an outlined sign in its
// left margin and a printing press in the right one. The page's one torn shape is common to both, with the wall of old papers that it
// opens on the CV. The stars come out at night, and by day only through the hole in the 404 page. Whatever is measured from the
// window is client-only, so nothing unposed flashes before hydration; all of it is hidden from print and assistive technology.
export default function BackgroundStage({ signs }: { signs: Record<string, string> }) {
  const [mounted, setMounted] = useState(false);
  const onPaper = usePathname() === '/';

  useEffect(() => setMounted(true), []);

  return (
    <div className="bg-stage no-print" data-ground={onPaper ? 'paper' : 'clean'} aria-hidden="true">
      {mounted && (
        <>
          <CosmosCanvas />
          <RotaryPress />
          <MarginSign signs={signs} />
          <PageShape />
        </>
      )}
      {onPaper && (
        <>
          <div className="bg-crease" />
          <InkMisregistration />
          <RegistrationMark corner="tl" />
          <RegistrationMark corner="tr" />
          <RegistrationMark corner="bl" />
          <RegistrationMark corner="br" />
          <PressLamp />
          <div className="bg-grain" />
          <div className="bg-vignette" />
        </>
      )}
    </div>
  );
}
