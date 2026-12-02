// The outage notice above the poem form (components/OutageNotice.vue): after an
// hour in which the Sint could not write poems, it says so, says sorry and
// points to the contact form. It never says why.
//
// Set without a deploy, as the Worker secret NUXT_PUBLIC_OUTAGE_NOTICE:
//   2026-12-02 20:00-21:00 until 2026-12-03
// = on 2 December between 20:00 and 21:00 (Dutch time, as shown); the notice
// shows until the end of 3 December in the Netherlands (23:00 UTC, winter
// time, like the season gifts). Empty or not in this form: no notice.

export interface OutageNotice {
  /** The whole setting: a visitor who closed this notice still sees a new one. */
  id: string;
  /** YYYY-MM-DD */
  date: string;
  from: string;
  to: string;
  /** Hidden from this moment on (ms). */
  until: number;
}

const FORMAT = /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d) until (\d{4})-(\d{2})-(\d{2})$/;

/** The notice in the setting, or null when it is empty, malformed or over. */
export function parseOutageNotice(setting: unknown, now = Date.now()): OutageNotice | null {
  const id = String(setting ?? '').trim().replace(/\s+/g, ' ');
  const match = FORMAT.exec(id);
  if (!match) return null;
  const [, date, fromH, fromM, toH, toM, year, month, day] = match as unknown as string[];
  const until = Date.UTC(Number(year), Number(month) - 1, Number(day), 23);
  // A date that does not exist (31 November) rolls over: refuse it.
  if (new Date(until).getUTCDate() !== Number(day) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return null;
  if (until <= now) return null;
  return { id, date: date!, from: `${fromH}:${fromM}`, to: `${toH}:${toM}`, until };
}

/** "2 december" / "2 December": the day of the outage in the site language. */
export function outageDay(date: string, locale: 'nl' | 'en'): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    timeZone: 'UTC', day: 'numeric', month: 'long',
  });
}
