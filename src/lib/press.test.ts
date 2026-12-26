import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { angleOf, nextSpeed, pressFor, type Room, type Wheel } from './press';

const DESKTOP: Room = { width: 1920, height: 1080, margin: 388 };
const LAPTOP: Room = { width: 1280, height: 720, margin: 68 };
const PHONE: Room = { width: 390, height: 844, margin: 16 };

// Windows with room beside the text, from a small laptop to a very wide or very tall screen.
const roomy = fc.record({ width: fc.integer({ min: 1280, max: 3840 }), height: fc.integer({ min: 500, max: 2200 }) }).map(({ width, height }) => ({ width, height, margin: (width - 1240) / 2 + 48 }));

// Whether two wheels touch each other.
const touch = (first: Wheel, second: Wheel) => Math.abs(Math.hypot(second.x - first.x, second.y - first.y) - first.radius - second.radius) < 0.001;

describe('the press', () => {
  it('stands in the right margin and never in the text, whatever the window', async () => {
    await fc.assert(
      fc.property(roomy, (room) => {
        for (const { x, reach } of pressFor(room)!.wheels) expect(x - reach).toBeGreaterThanOrEqual(room.width - room.margin);
      }),
    );
  });

  it('shows a good piece of itself, even on a small laptop', () => {
    for (const room of [DESKTOP, LAPTOP]) {
      expect(Math.min(...pressFor(room)!.wheels.map(({ x, reach }) => x - reach))).toBeLessThan(room.width - room.margin * 0.8);
    }
  });

  it('is left out where there is no margin', () => {
    expect(pressFor(PHONE)).toBeNull();
  });

  it('moves the rim that faces the page up as the page moves up', () => {
    const [flywheel] = pressFor(DESKTOP)!.wheels;
    // How far the leftmost point of the rim has sunk a little later.
    const sunk = flywheel.radius * Math.sin(Math.PI + angleOf(flywheel, 10) - angleOf(flywheel, 0));
    expect(sunk).toBeCloseTo(-10, 1);
  });

  it('turns wheels that touch in opposite ways, and threads the paper through every point where they do', () => {
    const { wheels, paper } = pressFor(DESKTOP)!;
    expect(wheels).toHaveLength(4);
    wheels.slice(1).forEach((wheel, index) => {
      const before = wheels[index];
      const share = before.radius / (before.radius + wheel.radius);
      expect(touch(before, wheel)).toBe(true);
      expect(before.way).toBe(-wheel.way);
      expect(paper).toContain(`${(before.x + (wheel.x - before.x) * share).toFixed(1)} ${(before.y + (wheel.y - before.y) * share).toFixed(1)}`);
    });
  });

  it('draws nothing that a browser cannot read', () => {
    for (const room of [DESKTOP, LAPTOP]) {
      const { wheels, shade, paper } = pressFor(room)!;
      for (const path of [...wheels.flatMap(({ body, lines }) => [body, lines]), shade, paper]) expect(path).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
});

describe('the speed of the wheels', () => {
  const { topStep } = pressFor(DESKTOP)!;

  it('is never higher than a calm turn, on a fast screen or a slow one', async () => {
    const frame = fc.record({ moved: fc.integer({ min: -9000, max: 9000 }), seconds: fc.double({ min: 1 / 240, max: 0.1, noNaN: true }) });
    await fc.assert(
      fc.property(fc.array(frame, { maxLength: 60 }), (frames) => {
        let speed = 0;
        for (const { moved, seconds } of frames) {
          speed = nextSpeed(speed, moved, seconds, topStep);
          expect(Math.abs(speed * seconds)).toBeLessThanOrEqual(topStep + 0.001);
        }
      }),
    );
  });

  it('takes up the speed of the page, and comes to rest within a second', () => {
    let speed = 0;
    for (let frame = 0; frame < 60; frame += 1) speed = nextSpeed(speed, 5, 1 / 60, topStep);
    expect(speed).toBeCloseTo(300, 0);
    for (let frame = 0; frame < 60; frame += 1) speed = nextSpeed(speed, 0, 1 / 60, topStep);
    expect(speed).toBe(0);
  });
});
