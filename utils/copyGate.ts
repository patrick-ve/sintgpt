// A/B test "copy gate" (owner's decision, 4 Dec 2026, see #48 in ISSUES.md).
// Group A: as before, a free visitor copies the poem and saves it as a PDF.
// Group B: a free visitor reads and shares the poem for free (the share
// sheet, the link, WhatsApp, e-mail), but "Kopieer gedicht" and
// "Opslaan als PDF" open the payment window. Any purchase opens them.
//
// The browser picks the group once, 50/50, the first time a free visitor has
// a poem on screen, and keeps it in localStorage. The group only decides what
// the page shows; it never gives access. Every browser event of that browser
// carries the group (`blob19`), so payments can be split per group.
// `NUXT_PUBLIC_COPY_GATE=off` puts every browser in A without a deploy.
//
// Buyers are never locked out: a browser that ever had access (a payment, a
// gift, a restored payment) keeps `paid` in the same storage, never joins the
// test and never sees the lock, also after its access ends (1 gedicht and
// 3 gedichten end after pakjesavond). A group-B browser that pays keeps its
// group, so its payment counts for B.

export const COPY_GATE_STORAGE_KEY = 'sintgpt-experiment';
export const COPY_GATE_GROUPS = ['A', 'B'] as const;
export type CopyGateGroup = (typeof COPY_GATE_GROUPS)[number];

/** The value in the events: `copy-gate:A` or `copy-gate:B`. */
export const EXPERIMENT_TAGS = ['copy-gate:A', 'copy-gate:B'] as const;
export type ExperimentTag = (typeof EXPERIMENT_TAGS)[number];

export const experimentTag = (group: CopyGateGroup): ExperimentTag => `copy-gate:${group}`;

/** 50/50 from a number in [0, 1). */
export function pickCopyGateGroup(random: number): CopyGateGroup {
  return random < 0.5 ? 'A' : 'B';
}

/** The kill switch: anything but `off` runs the test. */
export function copyGateEnabled(setting: unknown): boolean {
  return String(setting ?? '').trim().toLowerCase() !== 'off';
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface CopyGateState {
  group: CopyGateGroup | null;
  /** This browser had access at some time. */
  paid: boolean;
}

/** What this browser keeps for the test. Never throws. */
export function readCopyGateState(storage: StorageLike | undefined): CopyGateState {
  try {
    const value = JSON.parse(storage?.getItem(COPY_GATE_STORAGE_KEY) ?? 'null') as { copyGate?: unknown; paid?: unknown } | null;
    const group = (COPY_GATE_GROUPS as readonly unknown[]).includes(value?.copyGate) ? value!.copyGate as CopyGateGroup : null;
    return { group, paid: value?.paid === true };
  } catch {
    return { group: null, paid: false };
  }
}

/** The group this browser has, or null. Never throws. */
export function readCopyGateGroup(storage: StorageLike | undefined): CopyGateGroup | null {
  return readCopyGateState(storage).group;
}

function saveCopyGateState(storage: StorageLike | undefined, state: CopyGateState): void {
  try {
    storage?.setItem(COPY_GATE_STORAGE_KEY, JSON.stringify({
      ...(state.group ? { copyGate: state.group } : {}),
      ...(state.paid ? { paid: true } : {}),
    }));
  } catch {
    // Private mode or full storage: it lives for this page only.
  }
}

export function saveCopyGateGroup(storage: StorageLike | undefined, group: CopyGateGroup): void {
  saveCopyGateState(storage, { ...readCopyGateState(storage), group });
}

/** This browser had access: it stays out of the lock for good. */
export function markCopyGatePaid(storage: StorageLike | undefined): void {
  const state = readCopyGateState(storage);
  if (!state.paid) saveCopyGateState(storage, { ...state, paid: true });
}
