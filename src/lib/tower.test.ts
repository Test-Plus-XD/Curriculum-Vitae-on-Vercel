import { describe, expect, it } from 'vitest';
import { ALL_COURSES, SEMESTERS } from './education';
import { TOWER, capstone, towerBricks, towerRows } from './tower';

describe('the course tower', () => {
  const counts = SEMESTERS.map((semester, index) => semester.courses.length - (index === SEMESTERS.length - 1 ? 1 : 0));

  it('has one square for every course, counting the capstone', () => {
    expect(towerBricks(counts)).toHaveLength(ALL_COURSES.length - 1);
  });

  it('never stands a wider row on a narrower one', () => {
    for (let count = 1; count < 40; count += 1) {
      const rows = towerRows(count);
      expect(rows.reduce((sum, size) => sum + size, 0)).toBe(count);
      rows.slice(2).forEach((size, index) => expect(size).toBeLessThanOrEqual(rows[index + 1]));
    }
  });

  it('is built from the ground up in the order the courses were taken', () => {
    const bricks = towerBricks(counts);
    bricks.slice(1).forEach((brick, index) => {
      expect(brick.semester).toBeGreaterThanOrEqual(bricks[index].semester);
      expect(brick.y).toBeLessThanOrEqual(bricks[index].y);
    });
  });

  it('keeps the capstone inside the drawing, resting on the top row', () => {
    const top = Math.min(...towerBricks(counts).map((brick) => brick.y)) - TOWER.side / 2;
    const cap = capstone(counts);
    expect(cap.y + TOWER.cap / 2).toBeGreaterThan(top - 14);
    expect(cap.y - TOWER.cap * 0.6).toBeGreaterThan(0);
    expect(cap.x + TOWER.cap * 0.6).toBeLessThan(TOWER.width);
  });
});
