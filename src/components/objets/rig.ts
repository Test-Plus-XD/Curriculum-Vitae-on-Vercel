/// The wire of the mobile, its strings, clamps and catalogue tags are drawn in the page and not in the 3D scene, so that they stay sharp and
/// follow the theme. The baked prints and the live objects hang from the same rig: only the ends of the strings differ.

// Stage widths below this (CSS px) have the composition for phones; the style sheet gives them the taller stage at the same width.
export const NARROW_STAGE = 640;

// Where the four strings end in the two baked prints, as shares of the stage's width and height. Read off the live mobile when they were baked.
export const BAKED_ENDS = {
  wide: [[0.1187, 0.2515], [0.3886, 0.4559], [0.6412, 0.3], [0.8365, 0.4672]],
  narrow: [[0.1443, 0.2184], [0.3923, 0.4694], [0.6284, 0.2628], [0.8393, 0.5013]],
} as const;

// One string: where it leaves the wire, where it ends, and how far down its tag rides.
export interface Sling {
  x: number;
  wire: number;
  end: number;
  tag: number;
}

// Lays out the strings in a stage of this height. Tags ride the upper half of the string, at alternating heights, so neighbours never crowd
// each other.
export function layOut(height: number, ends: readonly { x: number; y: number }[]): Sling[] {
  const wire = height * 0.06;
  return ends.map(({ x, y }, index) => ({ x, wire, end: y, tag: wire + (y - wire) * (0.3 + (index % 2) * 0.2) }));
}

// The wire itself, from beyond one edge of the stage to beyond the other, sagging a little.
export function wirePath(width: number, height: number): string {
  const y = height * 0.06;
  return `M -20 ${y} C ${width * 0.28} ${y - 6}, ${width * 0.66} ${y + 7}, ${width + 20} ${y - 2}`;
}

// The baked ends in the pixels of a stage.
export function bakedEnds(width: number, height: number) {
  return BAKED_ENDS[width < NARROW_STAGE ? 'narrow' : 'wide'].map(([x, y]) => ({ x: x * width, y: y * height }));
}

// How long a string has to be before its tag has its full size, in CSS pixels.
const TAG_ROOM = 40;

// Takes hold of a rig in the page and returns the function that ties it, in CSS pixels of the stage. A string without an end is hidden, and so is
// one whose object is still above the wire.
export function takeRig(rig: SVGSVGElement) {
  const arm = rig.querySelector<SVGPathElement>('.objets-arm');
  const lines = Array.from(rig.querySelectorAll<SVGLineElement>('[data-sling]'));
  const tags = Array.from(rig.querySelectorAll<SVGGElement>('[data-sling-tag]'));
  const clamps = Array.from(rig.querySelectorAll<SVGRectElement>('[data-clamp]'));
  const tapes = Array.from(rig.querySelectorAll<SVGRectElement>('[data-tape]'));

  return (width: number, height: number, ends: readonly { x: number; y: number }[]) => {
    const slings = layOut(height, ends);
    const wire = height * 0.06;
    // The tags are drawn in the rig's own CSS pixels, so they can run at full size on phones and zoomed pages.
    const scale = width < 480 ? 0.92 : width < 720 ? 0.96 : 1;
    rig.setAttribute('viewBox', `0 0 ${width} ${height}`);
    arm?.setAttribute('d', wirePath(width, height));
    tapes.forEach((tape, index) => {
      tape.setAttribute('x', String(index ? width - 28 : -8));
      tape.setAttribute('y', String(wire - 7 - index));
    });
    lines.forEach((line, index) => {
      const sling = slings[index];
      const length = sling ? sling.end - sling.wire : 0;
      if (clamps[index]) clamps[index].style.display = sling ? '' : 'none';
      for (const part of [line, tags[index]]) if (part) part.style.display = length > 0 ? '' : 'none';
      if (!sling) return;
      line.setAttribute('x1', String(sling.x));
      line.setAttribute('x2', String(sling.x));
      line.setAttribute('y1', String(sling.wire));
      line.setAttribute('y2', String(sling.end));
      clamps[index]?.setAttribute('x', String(sling.x - 4));
      clamps[index]?.setAttribute('y', String(sling.wire - 5));
      tags[index]?.setAttribute('transform', `translate(${sling.x} ${sling.tag}) rotate(-4) scale(${scale * Math.min(1, Math.max(0, length / TAG_ROOM))})`);
    });
  };
}
