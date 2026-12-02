import { describe, expect, it } from 'vitest';
import { outageDay, parseOutageNotice } from '../../utils/outageNotice';

const NOW = Date.parse('2026-12-02T22:00:00Z');

describe('parseOutageNotice', () => {
  it('reads the day, the hours and the end', () => {
    expect(parseOutageNotice('2026-12-02 20:00-21:00 until 2026-12-03', NOW)).toEqual({
      id: '2026-12-02 20:00-21:00 until 2026-12-03',
      date: '2026-12-02',
      from: '20:00',
      to: '21:00',
      until: Date.parse('2026-12-03T23:00:00Z'),
    });
  });

  it('accepts extra spaces', () => {
    expect(parseOutageNotice('  2026-12-02  20:00-21:00 until 2026-12-03 ', NOW)?.id)
      .toBe('2026-12-02 20:00-21:00 until 2026-12-03');
  });

  it('ends at 23:00 UTC on the last day', () => {
    const setting = '2026-12-02 20:00-21:00 until 2026-12-03';
    expect(parseOutageNotice(setting, Date.parse('2026-12-03T22:59:59Z'))).not.toBeNull();
    expect(parseOutageNotice(setting, Date.parse('2026-12-03T23:00:00Z'))).toBeNull();
  });

  it('shows nothing for an empty or malformed setting', () => {
    for (const setting of [undefined, '', 'on', '2026-12-02 20:00 until 2026-12-03', '2026-12-02 25:00-21:00 until 2026-12-03', '2026-12-02 20:00-21:00 until 2026-11-31', '2026-12-02 20:00-21:00']) {
      expect(parseOutageNotice(setting, NOW), String(setting)).toBeNull();
    }
  });
});

describe('outageDay', () => {
  it('names the day in the site language', () => {
    expect(outageDay('2026-12-02', 'nl')).toBe('2 december');
    expect(outageDay('2026-12-02', 'en')).toBe('2 December');
  });
});
