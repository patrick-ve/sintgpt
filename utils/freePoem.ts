import { FREE_POEM_WINDOW_MS } from './poemLimits';

/** What the page keeps about the free poem (part of `sinterklaas-payment`). */
export interface FreePoemState {
  poemCount: number;
  /** The free visitor's one free rewrite (with a wish) is used. */
  freeRewriteUsed?: boolean;
  /** When the free poem of this window was used (ms). After 7 days the visitor gets a new one. */
  freePoemAt?: number;
}

/**
 * The stored count with a new window when the old one ended. A state from
 * before 1 Dec 2026 has no date: its 7 days start now, so nobody gets an extra
 * poem from the change (the page gave 1 per browser, ever, until then).
 */
export function freePoemWindow<T extends FreePoemState>(state: T, now: number): T {
  if (state.poemCount <= 0 && !state.freeRewriteUsed) return state;
  if (typeof state.freePoemAt !== 'number') return { ...state, freePoemAt: now };
  if (now - state.freePoemAt < FREE_POEM_WINDOW_MS) return state;
  return { ...state, poemCount: 0, freeRewriteUsed: false, freePoemAt: undefined };
}
