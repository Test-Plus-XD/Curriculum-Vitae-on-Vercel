/// The tower on the Education page: one square for every course, stacked in the order the courses were taken, with the
/// Final Year Project as a larger red capstone. Pure geometry; `components/CourseTower.tsx` draws it.
import { rng } from './collage';

// One square of the tower, in the drawing's own units. `semester` counts from 0.
export interface Brick {
  x: number;
  y: number;
  angle: number;
  semester: number;
}

// The drawing's box, the side of an ordinary square and the side and tilt of the capstone.
export const TOWER = { width: 340, height: 640, side: 62, cap: 124, capAngle: -9 } as const;

// How many squares stand in each row from the ground up: broad at the foot, then narrower until they stand singly.
export function towerRows(count: number): number[] {
  const rows: number[] = [];
  for (let left = count, index = 0; left > 0; index += 1) {
    const size = Math.min(left, 3, Math.floor(index / 2) + 1);
    rows.push(size);
    left -= size;
  }
  return rows.reverse();
}

// How far a row has drifted sideways: the tower leans a little more with every storey, as if built by hand.
const lean = (row: number) => Math.sin(row * 1.7) * 5 + row * 2.4;

// Stacks the squares. `semesters` holds the number of courses in each semester, the capstone left out.
export function towerBricks(semesters: readonly number[]): Brick[] {
  const owners = semesters.flatMap((count, semester) => Array.from({ length: count }, () => semester));
  const random = rng(1919);
  const bricks: Brick[] = [];
  towerRows(owners.length).forEach((size, row) => {
    for (let column = 0; column < size; column += 1) {
      bricks.push({
        x: TOWER.width / 2 - 12 + lean(row) + (column - (size - 1) / 2) * (TOWER.side + 1.5),
        y: TOWER.height - TOWER.side * (row + 0.5),
        angle: (random() - 0.5) * 5,
        semester: owners[bricks.length],
      });
    }
  });
  return bricks;
}

// Where the capstone balances: its lowest corner rests on the topmost row.
export function capstone(semesters: readonly number[]): { x: number; y: number } {
  const rows = towerRows(semesters.reduce((sum, count) => sum + count, 0)).length;
  const angle = (Math.abs(TOWER.capAngle) * Math.PI) / 180;
  const reach = (TOWER.cap / 2) * (Math.cos(angle) + Math.sin(angle));
  return { x: TOWER.width / 2 - 12 + lean(rows), y: TOWER.height - TOWER.side * rows - reach + 6 };
}
