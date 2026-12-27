// How wide the stamp's typeface sets each character, in ems: Unbounded at weight 700, measured from the font file. Anything
// missing here, such as a star or a Chinese character, comes from another face and takes a full em.
const WIDTHS: Record<string, number> = {
  A: 0.96, B: 0.88, C: 0.93, D: 0.93, E: 0.79, F: 0.77, G: 0.96, H: 0.94, I: 0.35, J: 0.81, K: 0.87, L: 0.76, M: 1.24,
  N: 0.97, O: 0.96, P: 0.81, Q: 0.96, R: 0.85, S: 0.84, T: 0.82, U: 0.88, V: 0.94, W: 1.36, X: 0.87, Y: 0.92, Z: 0.81,
  a: 0.83, b: 0.81, c: 0.76, d: 0.83, e: 0.73, é: 0.73, f: 0.59, g: 0.81, h: 0.78, i: 0.32, j: 0.32, k: 0.74, l: 0.32,
  m: 1.21, n: 0.79, o: 0.79, p: 0.81, q: 0.81, r: 0.55, s: 0.75, t: 0.6, u: 0.78, v: 0.77, w: 1.14, x: 0.72, y: 0.78,
  z: 0.69, '0': 0.93, '1': 0.52, '2': 0.83, '3': 0.84, '4': 0.86, '5': 0.81, '6': 0.86, '7': 0.75, '8': 0.89, '9': 0.86,
  ' ': 0.25, '·': 0.31, '№': 1.53,
};

// One character of a ring inscription, and how far clockwise from the top it stands, in degrees.
export interface RingLetter {
  char: string;
  angle: number;
}

// The width of a line in ems, letter by letter.
export function lineWidth(text: string): number {
  return Array.from(text).reduce((sum, char) => sum + (WIDTHS[char] ?? 1), 0);
}

// Sets a line round a circle as a stamp maker does: each letter takes the room its own width needs, and the room left over is
// shared out evenly, so the inscription always closes on itself. It starts at nine o'clock and reads clockwise. `ems` is the
// circumference measured in the size of the lettering.
export function ringLetters(text: string, ems: number): RingLetter[] {
  const characters = Array.from(text);
  const spare = (ems - lineWidth(text)) / Math.max(1, characters.length);
  let along = 0;
  return characters.flatMap((char) => {
    const room = (WIDTHS[char] ?? 1) + spare;
    const middle = along + room / 2;
    along += room;
    return char === ' ' ? [] : [{ char, angle: Math.round((middle / ems) * 3600) / 10 - 90 }];
  });
}
