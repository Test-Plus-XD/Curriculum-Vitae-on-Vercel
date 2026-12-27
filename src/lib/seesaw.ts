/// The seesaw at the top of Projects and Education (components/Seesaw.tsx): when the museum piece lands on the short end of the beam, the title at
/// the long end is thrown up. How far depends on what is written above it, because that is there to be read and the title must not fly into it.

// Where something stands that is to be read, in the pixels of the window.
export interface Writing {
  left: number;
  right: number;
  bottom: number;
}

// The title as it rests: the upper corner at the far end of the beam, and the height of the word.
export interface Title {
  left: number;
  top: number;
  height: number;
}

// How far the beam dips past the level before the title wins, in degrees, and how high the title hops off it, in pixels.
export interface Leap {
  dip: number;
  hop: number;
}

// The leap in all its glory, where nothing is in the way.
export const FULL_LEAP: Leap = { dip: 2.5, hop: 44 };
// How far the title stays away from the writing, in pixels.
const CLEARANCE = 10;

// The sine of an angle in degrees, and back.
export const sine = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
const degreesOf = (value: number) => (Math.asin(Math.max(-1, Math.min(1, value))) * 180) / Math.PI;

// The greatest leap for which there is room. `tilt` is the slope of the beam at rest, in degrees, and `wedge` how far to the right it turns. The
// further a point lies from the wedge the higher it goes, so each end of every writing is looked at by itself. The beam comes first: the title
// hops only into what this leaves.
export function leapUnder(writings: readonly Writing[], title: Title, wedge: number, tilt: number): Leap {
  const slope = Math.tan((tilt * Math.PI) / 180);
  const ends = writings
    .filter(({ bottom }) => bottom < title.top + title.height / 2)
    .flatMap(({ left, right, bottom }) =>
      [left, right].map((x) => {
        const place = Math.max(x, title.left);
        return { arm: wedge - place, room: Math.max(0, title.top - (place - title.left) * slope - bottom - CLEARANCE) };
      }),
    )
    .filter(({ arm }) => arm > 0);
  const highest = Math.min(...ends.map(({ arm, room }) => degreesOf(room / arm - sine(tilt))));
  const dip = Math.max(-tilt, Math.min(FULL_LEAP.dip, highest));
  const left = Math.min(...ends.map(({ arm, room }) => room - arm * (sine(tilt) + sine(dip))));
  return { dip, hop: Math.max(0, Math.min(FULL_LEAP.hop, left)) };
}
