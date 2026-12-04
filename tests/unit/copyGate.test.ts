import { describe, expect, it } from 'vitest';
import {
  COPY_GATE_STORAGE_KEY,
  copyGateEnabled,
  experimentTag,
  markCopyGatePaid,
  pickCopyGateGroup,
  readCopyGateState,
  readCopyGateGroup,
  saveCopyGateGroup,
} from '../../utils/copyGate';
import { ClientEventSchema } from '../../server/utils/analytics';
import { CLIENT_EVENTS } from '../../utils/analyticsEvents';

const memory = () => {
  const items = new Map<string, string>();
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
};

describe('copy gate group', () => {
  it('splits 50/50', () => {
    expect(pickCopyGateGroup(0)).toBe('A');
    expect(pickCopyGateGroup(0.4999)).toBe('A');
    expect(pickCopyGateGroup(0.5)).toBe('B');
    expect(pickCopyGateGroup(0.9999)).toBe('B');
    let b = 0;
    for (let i = 0; i < 10_000; i++) if (pickCopyGateGroup(i / 10_000) === 'B') b++;
    expect(b).toBe(5_000);
  });

  it('keeps the group in the browser', () => {
    const storage = memory();
    expect(readCopyGateGroup(storage)).toBeNull();
    saveCopyGateGroup(storage, 'B');
    expect(readCopyGateGroup(storage)).toBe('B');
    expect(JSON.parse(storage.getItem(COPY_GATE_STORAGE_KEY)!)).toEqual({ copyGate: 'B' });
  });

  it('ignores a broken or unknown value, and storage that throws', () => {
    const storage = memory();
    storage.setItem(COPY_GATE_STORAGE_KEY, '{nope');
    expect(readCopyGateGroup(storage)).toBeNull();
    storage.setItem(COPY_GATE_STORAGE_KEY, JSON.stringify({ copyGate: 'C' }));
    expect(readCopyGateGroup(storage)).toBeNull();
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(readCopyGateGroup(broken)).toBeNull();
    expect(() => saveCopyGateGroup(broken, 'A')).not.toThrow();
    expect(readCopyGateGroup(undefined)).toBeNull();
  });

  it('remembers a browser that had access, with or without a group', () => {
    const storage = memory();
    expect(readCopyGateState(storage)).toEqual({ group: null, paid: false });
    markCopyGatePaid(storage);
    expect(readCopyGateState(storage)).toEqual({ group: null, paid: true });
    // A group-B browser that pays keeps its group (its payment counts for B).
    const buyer = memory();
    saveCopyGateGroup(buyer, 'B');
    markCopyGatePaid(buyer);
    expect(readCopyGateState(buyer)).toEqual({ group: 'B', paid: true });
    saveCopyGateGroup(buyer, 'B');
    expect(readCopyGateState(buyer).paid).toBe(true);
  });

  it('runs unless the kill switch says off', () => {
    expect(copyGateEnabled('')).toBe(true);
    expect(copyGateEnabled(undefined)).toBe(true);
    expect(copyGateEnabled('off')).toBe(false);
    expect(copyGateEnabled(' OFF ')).toBe(false);
  });
});

describe('copy gate events', () => {
  it('are known browser events that carry the group', () => {
    expect(CLIENT_EVENTS).toContain('Experiment');
    expect(CLIENT_EVENTS).toContain('Copy gate');
    const parsed = ClientEventSchema.parse({ name: 'Copy gate', detail: 'copy', experiment: experimentTag('B') });
    expect(parsed.experiment).toBe('copy-gate:B');
    expect(ClientEventSchema.safeParse({ name: 'Experiment', detail: 'copy-gate:A', experiment: 'copy-gate:A' }).success).toBe(true);
  });

  it('refuse any other group value', () => {
    expect(ClientEventSchema.safeParse({ name: 'Copy gate', experiment: 'copy-gate:C' }).success).toBe(false);
    expect(ClientEventSchema.safeParse({ name: 'Copy gate', experiment: 'Jan' }).success).toBe(false);
  });
});
