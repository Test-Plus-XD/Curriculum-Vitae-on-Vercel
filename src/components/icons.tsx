import type { ReactNode, SVGProps } from 'react';

/// The site's own icons, cut like Isotype pictograms of the 1920s: solid shapes, square ends, no outlines and no rounded
/// corners. Every one fills the same 24-unit square with the current text colour, so an icon carries the same weight as
/// the black type beside it. The GitHub, LinkedIn and YouTube marks are those companies' own logos (paths from Simple
/// Icons, CC0); all the others were drawn for this site.

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

// Makes one icon component. Icons are decorative by default, because the text beside them already says what they mean.
function cut(name: string, shapes: ReactNode) {
  function Icon({ size = 24, className = '', ...rest }: IconProps) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={`icon icon-${name} ${className}`} aria-hidden="true" {...rest}>
        {shapes}
      </svg>
    );
  }
  Icon.displayName = `Icon(${name})`;
  return Icon;
}

// Arrows: a wedge on a bar.
export const ArrowRight = cut('arrow-right', <path d="M1.5 9.2h10V3L22.5 12l-11 9v-6.2h-10z" />);
export const ArrowLeft = cut('arrow-left', <path d="M22.5 9.2h-10V3L1.5 12l11 9v-6.2h10z" />);
export const ArrowDown = cut('arrow-down', <path d="M9.2 1.5v10H3l9 11 9-11h-6.2v-10z" />);
export const ArrowUpRight = cut('arrow-up-right', <path d="M7.5 2.5h14v14l-4.6-4.6L6.4 22.4 1.6 17.6 12.1 7.100z" />);

// An arrow bent round on itself, for doing something again.
export const Turn = cut('turn', <path d="M12 2.2a9.8 9.8 0 1 0 9.8 9.8h-4a5.8 5.8 0 1 1-5.8-5.8v3.6l8-5.7-8-5.5z" />);

// A heavy cross, for closing.
export const X = cut('close', <path d="M5.4 1.8 12 8.400l6.6-6.6 3.6 3.600L15.6 12l6.6 6.6-3.6 3.600L12 15.600l-6.6 6.6-3.6-3.600L8.4 12 1.8 5.400z" />);

// A triangle to play and two bars to pause, for the abstracts.
export const Play = cut('play', <path d="M4 1.5 22.5 12 4 22.500z" />);
export const Pause = cut('pause', <path d="M3.5 2h6.500v20H3.500zM14 2h6.500v20H14z" />);

// A triangle punched out of a disc, for the newspaper's photographs.
export const PlayCircle = cut('play-disc', <path fillRule="evenodd" d="M12 .8a11.2 11.2 0 1 0 0 22.400A11.2 11.2 0 0 0 12 .8zM8.8 5.8 18.6 12l-9.8 6.200z" />);

// A pennant on its pole, for milestones.
export const Flag = cut('flag', <path d="M3 1h3.400v22H3zM8 2.2 22.5 8.2 8 14.200z" />);

// A mast sending out waves, for links to a live site.
export const Radio = cut(
  'mast',
  <>
    <path d="M12 9.6 17 23h-3.200L12 17.6 10.2 23H7z" />
    <circle cx="12" cy="7.2" r="2.5" />
    <path d="M7.4 11.200a6 6 0 0 1 0-8M16.6 11.200a6 6 0 0 0 0-8M4 14.200a10.5 10.5 0 0 1 0-14M20 14.200a10.5 10.5 0 0 0 0-14" fill="none" stroke="currentColor" strokeWidth="2.2" />
  </>,
);

// A sheet going in and a sheet coming out, for printing the CV.
export const Printer = cut('printer', <path fillRule="evenodd" d="M6 1h12v6H6zM1 8.400h22v10h-3.600V14H4.600v4.400H1zm18 2.100h1.900v1.900H19zM6.8 15.800h10.400V23H6.800z" />);

// A disc with eight wedges for rays, and the crescent cut from the same disc, for the theme switch.
export const Sun = cut(
  'sun',
  <>
    <circle cx="12" cy="12" r="5.2" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
      <path key={angle} d="M9.9 5.4 12 .4l2.1 5z" transform={`rotate(${angle} 12 12)`} />
    ))}
  </>,
);
export const Moon = cut('moon', <path d="M14.2 1.200A11 11 0 1 0 22.8 16 9 9 0 0 1 14.2 1.200z" />);

// The contacts: an envelope, a desk telephone and a speech balloon.
export const Mail = cut('envelope', <path d="M1 3.800h22L12 12.900zM1 7.200l11 9.1 11-9.100v13H1z" />);
export const Phone = cut('telephone', <path fillRule="evenodd" d="M1 10.600C1 5 5.6 2.6 12 2.600S23 5 23 10.600h-6.300V7.900H7.300v2.700zM6.6 11.600h10.800L21.4 21.400H2.600zM12 13.600a2.9 2.9 0 1 0 0 5.8 2.9 2.9 0 0 0 0-5.800z" />);
export const MessageCircle = cut('balloon', <path fillRule="evenodd" d="M1.5 2.500h21v14.200h-10L6 22.500v-5.800H1.500zM8 7.900a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.600zm8 0a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.600z" />);

// The companies' own marks.
export const Github = cut(
  'github',
  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />,
);
export const Linkedin = cut(
  'linkedin',
  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />,
);
export const Youtube = cut(
  'youtube',
  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />,
);
