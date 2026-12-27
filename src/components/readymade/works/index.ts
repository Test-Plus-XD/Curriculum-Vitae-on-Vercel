import type { StageOptions } from '../stage';
import { duchamp } from './duchamp';
import { hausmann } from './hausmann';
import { manRay } from './manray';
import { sort } from './sort';
import type { Work } from './types';

// The readymades, each after a Dada original, and the lead type on the landing page, which is after nobody.
export type ReadymadeName = 'hausmann' | 'duchamp' | 'manray';
export type WorkName = ReadymadeName | 'sort';

export interface WorkEntry {
  build: Work;
  stage?: StageOptions;
  // It stands on a seesaw, and its entrance begins when that throws it into the air (THROW_EVENT).
  thrown?: boolean;
  // Horizontal drags act on the piece (a click still triggers its action).
  drag?: boolean;
}

// All of them are printed in the same tones. The seed is only the way in which the scissors wandered.
export const WORKS: Record<WorkName, WorkEntry> = {
  hausmann: { build: hausmann, thrown: true, stage: { print: { seed: 2.3 } } },
  duchamp: { build: duchamp, thrown: true, drag: true, stage: { print: { seed: 5.1 } } },
  manray: { build: manRay, stage: { print: { seed: 8.4 } } },
  // Small on the page, so a narrower margin.
  sort: { build: sort, stage: { print: { margin: 6, shadow: [8, 9], seed: 3.6 } } },
};
