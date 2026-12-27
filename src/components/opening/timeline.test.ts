import { describe, expect, it } from 'vitest';
import { LABELS as L } from './labels';

describe('opening timeline', () => {
  it('runs its beats in order and lasts between four and a half and five seconds', () => {
    const times = Object.values(L);
    expect(times[0]).toBe(0);
    times.slice(1).forEach((time, index) => expect(time, Object.keys(L)[index + 1]).toBeGreaterThan(times[index]));
    expect(L.end).toBeGreaterThanOrEqual(4.5);
    expect(L.end).toBeLessThanOrEqual(5);
  });

  it('stays flat for the first second', () => {
    expect(L.build).toBeGreaterThanOrEqual(1);
  });

  it('gives everything that is to be read its time', () => {
    // The name stands from the poster until it tears loose, and the mark on the forehead for as long as the camera rests.
    expect(L.scatter - L.poster).toBeGreaterThanOrEqual(1.2);
    expect(L.leave - L.head).toBeGreaterThan(0.39);
  });

  it('lets the hand take hold before it pulls, and show its catch before it lets go', () => {
    expect(L.pull - L.hand).toBeGreaterThanOrEqual(0.35);
    // The tearing and the turn of the wrist take less than half a second.
    expect(L.launch - L.pull).toBeGreaterThanOrEqual(0.65);
  });

  it('opens the window onto the page before the end, with time to see it', () => {
    expect(L.end - L.window).toBeGreaterThanOrEqual(0.5);
    expect(L.window - L.launch).toBeGreaterThanOrEqual(0.4);
    // The page starts its entrances before the window widens, not on the same frame.
    expect(L.reveal).toBeGreaterThan(L.launch);
    expect(L.window - L.reveal).toBeGreaterThanOrEqual(0.3);
  });
});
