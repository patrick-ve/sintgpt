import { describe, expect, it } from 'vitest';
import { freePoemWindow } from '../../utils/freePoem';
import { FREE_POEM_WINDOW_MS } from '../../utils/poemLimits';

const DAY = 24 * 60 * 60 * 1000;
const T0 = 1_800_000_000_000;

describe('freePoemWindow', () => {
  it('leaves a browser without a free poem alone', () => {
    const state = { poemCount: 0 };
    expect(freePoemWindow(state, T0)).toBe(state);
  });

  it('keeps the free poem used for 7 days', () => {
    expect(FREE_POEM_WINDOW_MS).toBe(7 * DAY);
    const state = { poemCount: 1, freeRewriteUsed: true, freePoemAt: T0 };
    expect(freePoemWindow(state, T0 + 6 * DAY)).toBe(state);
  });

  it('gives a new free poem and rewrite after 7 days', () => {
    const state = { poemCount: 1, freeRewriteUsed: true, freePoemAt: T0, trialPoem: 'x' };
    expect(freePoemWindow(state, T0 + 7 * DAY)).toEqual({
      poemCount: 0,
      freeRewriteUsed: false,
      freePoemAt: undefined,
      trialPoem: 'x',
    });
  });

  it('starts the 7 days now for a state from before the dates', () => {
    expect(freePoemWindow({ poemCount: 1 }, T0)).toEqual({ poemCount: 1, freePoemAt: T0 });
    expect(freePoemWindow({ poemCount: 0, freeRewriteUsed: true }, T0)).toMatchObject({ freePoemAt: T0 });
  });
});
