import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { TEETH, angleOf, gearOutline, nextSpeed, pressFor, type Room, type Wheel } from './press';

const DESKTOP: Room = { width: 1920, height: 1080, margin: 388 };
const LAPTOP: Room = { width: 1280, height: 720, margin: 68 };
const PHONE: Room = { width: 390, height: 844, margin: 16 };

// Windows with room beside the text, from a small laptop to a very wide or very tall screen.
const roomy = fc.record({ width: fc.integer({ min: 1280, max: 3840 }), height: fc.integer({ min: 500, max: 2200 }) }).map(({ width, height }) => ({ width, height, margin: (width - 1240) / 2 + 48 }));

// Whether two wheels touch each other.
const touch = (first: Wheel, second: Wheel) => Math.abs(Math.hypot(second.x - first.x, second.y - first.y) - first.radius - second.radius) < 0.001;

describe('the press', () => {
  it('stands beside the text and never in it, whatever the window', async () => {
    await fc.assert(
      fc.property(roomy, (room) => {
        const { wheels, beside } = pressFor(room);
        expect(beside).toBe(true);
        for (const { x, reach } of wheels) {
          const left = x + reach <= room.margin;
          const right = x - reach >= room.width - room.margin;
          expect(left || right).toBe(true);
        }
      }),
    );
  });

  it('shows a good piece of itself on either side, even on a small laptop', () => {
    for (const room of [DESKTOP, LAPTOP]) {
      const { wheels } = pressFor(room);
      expect(Math.max(...wheels.slice(0, 2).map(({ x, reach }) => x + reach))).toBeGreaterThan(room.margin * 0.8);
      expect(Math.min(...wheels.slice(2).map(({ x, reach }) => x - reach))).toBeLessThan(room.width - room.margin * 0.8);
    }
  });

  it('lies behind the words on a telephone, with three wheels and no paper', () => {
    const { wheels, beside, paper } = pressFor(PHONE);
    expect(beside).toBe(false);
    expect(wheels).toHaveLength(3);
    expect(paper).toBe('');
  });

  it('moves the rims that face the page up as the page moves up', () => {
    const { wheels } = pressFor(DESKTOP);
    const [gear, , flywheel] = wheels;
    // The height of the point of the rim nearest to the page, a little later: on the right of the gear and on the left of the flywheel.
    const rise = (wheel: Wheel, side: number) => wheel.radius * Math.sin(side + angleOf(wheel, 10) - angleOf(wheel, 0));
    expect(rise(gear, 0)).toBeCloseTo(-10, 1);
    expect(rise(flywheel, Math.PI)).toBeCloseTo(-10, 1);
  });

  it('turns wheels that touch in opposite ways', () => {
    const [gear, pinion, ...train] = pressFor(DESKTOP).wheels;
    for (const [first, second] of [[gear, pinion], ...train.slice(1).map((wheel, index) => [train[index], wheel])]) {
      expect(touch(first, second)).toBe(true);
      expect(first.way).toBe(-second.way);
    }
  });

  it('meets every tooth with a gap, however far the paper has run', async () => {
    const [gear, pinion] = pressFor(DESKTOP).wheels;
    const direction = Math.atan2(pinion.y - gear.y, pinion.x - gear.x);
    // Where a gear's teeth are at the point of contact, in teeth: a whole number is the middle of a tooth.
    const teethAt = (wheel: Wheel, teeth: number, side: number, travel: number) => ((side - angleOf(wheel, travel)) * teeth) / (Math.PI * 2);
    await fc.assert(
      fc.property(fc.double({ min: -50_000, max: 50_000, noNaN: true }), (travel) => {
        const sum = teethAt(gear, TEETH.gear, direction, travel) + teethAt(pinion, TEETH.pinion, direction + Math.PI, travel);
        expect(Math.abs(sum - Math.floor(sum) - 0.5)).toBeLessThan(0.001);
      }),
    );
  });

  it('threads the paper through every point where two rollers touch', () => {
    const { wheels, paper } = pressFor(DESKTOP);
    const train = wheels.slice(2);
    train.slice(1).forEach((wheel, index) => {
      const before = train[index];
      const share = before.radius / (before.radius + wheel.radius);
      expect(paper).toContain(`${(before.x + (wheel.x - before.x) * share).toFixed(1)} ${(before.y + (wheel.y - before.y) * share).toFixed(1)}`);
    });
  });

  it('draws nothing that a browser cannot read', () => {
    for (const room of [DESKTOP, LAPTOP, PHONE]) {
      const { wheels, shade, axes, paper } = pressFor(room);
      for (const path of [...wheels.flatMap(({ body, lines }) => [body, lines]), shade, axes, paper]) expect(path).not.toMatch(/NaN|Infinity|undefined/);
    }
    expect(gearOutline(12, 60, 10).match(/Q/g)).toHaveLength(24);
  });
});

describe('the speed of the wheels', () => {
  const { topStep, wheels } = pressFor(DESKTOP);

  it('never lets a tooth move so far in one frame that it seems to run backwards, on a fast screen or a slow one', async () => {
    const pitch = (Math.PI * 2 * wheels[0].radius) / TEETH.gear;
    const frame = fc.record({ moved: fc.integer({ min: -9000, max: 9000 }), seconds: fc.double({ min: 1 / 240, max: 0.1, noNaN: true }) });
    await fc.assert(
      fc.property(fc.array(frame, { maxLength: 60 }), (frames) => {
        let speed = 0;
        for (const { moved, seconds } of frames) {
          speed = nextSpeed(speed, moved, seconds, topStep);
          expect(Math.abs(speed * seconds)).toBeLessThan(pitch / 2);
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
