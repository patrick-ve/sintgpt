// Funnels for the analytics report and the dashboard. One definition: the
// report turns each step into SQL, the dashboard page gets the same steps as
// JSON and matches them against its rows.
//
// There are no visitor IDs, so a funnel compares totals of events, not the
// path of one visitor. A step can count more than the step before it.

export interface FunnelStep {
  name: string;
  /** Where the event is written: the browser can be blocked, the server always counts. */
  hint: 'browser' | 'server';
  /** The event names (blob1) that count. */
  events: string[];
  /** Only these details (blob9). */
  details?: string[];
  /** Only details that start with this text. */
  detailPrefix?: string;
  /** Only this tier (blob17). */
  tier?: string;
  /** Only these paths (blob2). */
  paths?: string[];
}

export interface Funnel {
  id: string;
  label: string;
  steps: FunnelStep[];
  /** The AI cost of this event goes in the note (the preview). */
  costEvent?: string;
  note: string;
}

export const FUNNELS: Funnel[] = [
  {
    id: 'visit',
    label: 'Visit to payment',
    steps: [
      { name: 'Page views', hint: 'browser', events: ['Page view'] },
      { name: 'Started the form', hint: 'browser', events: ['Form started'] },
      { name: 'Got a new poem', hint: 'server', events: ['Generate poem'] },
      { name: 'Saw the payment window', hint: 'browser', events: ['Show payment modal'] },
      { name: 'Went to checkout', hint: 'server', events: ['Proceed to payment'] },
      { name: 'Paid', hint: 'server', events: ['Payment verified'] },
    ],
    note: 'One visitor can view several pages.',
  },
  {
    id: 'preview',
    label: 'Write first, then pay',
    steps: [
      { name: 'Tried without poems left', hint: 'browser', events: ['No poems left'], detailPrefix: 'free' },
      { name: 'Got a preview', hint: 'server', events: ['Poem preview'] },
      { name: 'Saw the preview', hint: 'browser', events: ['Preview shown'], details: ['visible', 'hidden'] },
      { name: 'Opened the window from it', hint: 'browser', events: ['Show payment modal'], details: ['preview'] },
      { name: 'Read the whole poem', hint: 'server', events: ['Poem unlocked'], details: ['new'] },
    ],
    costEvent: 'Poem preview',
    note: '"Read the whole poem" is a preview unlocked after a payment, a gift or a restore. A checkout does not say which window it came from, so the funnel ends at the unlock. One visitor can try several times without poems left. "Saw the preview" exists since 4 Dec 2026 (0 before): it counts previews that reached an open page, so "Got a preview" minus this step is the visitors who left during the wait. Until 27 Nov 2026 and since 4 Dec 2026 the button of the preview has no price in it.',
  },
  {
    id: 'sale',
    label: 'Sinterklaasprijs',
    steps: [
      { name: 'Saw the offer', hint: 'browser', events: ['Sale offer'], details: ['shown'] },
      { name: 'Started a next poem or opened Gezin', hint: 'browser', events: ['Sale offer'], details: ['write', 'opened'] },
      { name: 'Saw the window from it', hint: 'browser', events: ['Show payment modal'], details: ['sale'] },
      { name: 'Went to checkout for Gezin', hint: 'server', events: ['Proceed to payment'], tier: 'gezin' },
      { name: 'Paid for Gezin', hint: 'server', events: ['Payment verified'], details: ['return'], tier: 'gezin' },
    ],
    note: 'The last two steps count every Gezin checkout and payment, also those that did not come from the offer. "Dismissed" is not a step: see the event list. Since 4 Dec 2026 the main button of the card starts the next poem ("write"), which leads to the preview funnel; "Bekijk Gezin" ("opened") opens the window.',
  },
  {
    id: 'surprise',
    label: 'Surprise ideas',
    steps: [
      { name: 'Got one idea after a poem', hint: 'server', events: ['Surprise teaser'] },
      { name: 'Asked for all 3', hint: 'browser', events: ['Show surprise ideas'], details: ['teaser'] },
      { name: 'Read all 3 after paying', hint: 'server', events: ['Surprise unlocked'] },
    ],
    costEvent: 'Surprise teaser',
    note: 'A visitor without Gezin or Hele familie gets one surprise idea after a poem and the other two as blurred shapes. "Read all 3" is the ideas opened after a payment, a gift or a restore. A checkout does not say which window it came from: the payment window of this funnel is "Show payment modal" with "surprise", which also counts the locked button.',
  },
  {
    id: 'shared',
    label: 'Shared poems',
    steps: [
      {
        name: 'Shared a poem', hint: 'browser',
        events: ['Copy share link', 'Shared via WhatsApp', 'Shared via Email', 'Shared via Facebook', 'Shared via share sheet'],
      },
      { name: 'Reader opened the page', hint: 'browser', events: ['Page view'], paths: ['/g/:id', '/gedicht'] },
      { name: 'Reader saw the poem', hint: 'browser', events: ['Open shared poem'] },
      { name: 'Reader went to the form', hint: 'browser', events: ['Shared poem to form'] },
    ],
    note: 'Every share sheet counts, also one the visitor cancelled. One share can reach many readers, so a later step can be larger. Readers who write a poem are in the "Ways to the form" tab.',
  },
];

const sqlText = (value: string) => `'${value.replace(/'/g, "''")}'`;
const sqlList = (values: string[]) => values.map(sqlText).join(', ');

/** The SQL condition for one step. */
export function stepCondition(step: FunnelStep): string {
  const parts = [`blob1 IN (${sqlList(step.events)})`];
  if (step.details) parts.push(`blob9 IN (${sqlList(step.details)})`);
  if (step.detailPrefix) parts.push(`blob9 LIKE ${sqlText(`${step.detailPrefix}%`)}`);
  if (step.tier) parts.push(`blob17 = ${sqlText(step.tier)}`);
  if (step.paths) parts.push(`blob2 IN (${sqlList(step.paths)})`);
  return parts.join(' AND ');
}

/** One row: a column per step (step_1, step_2, ...) and the cost, if the funnel has one. */
export function funnelQuery(funnel: Funnel, dataset: string, where: string): string {
  const columns = funnel.steps.map((step, i) => `SUM(_sample_interval * if(${stepCondition(step)}, 1, 0)) AS step_${i + 1}`);
  if (funnel.costEvent) {
    columns.push(`round(SUM(_sample_interval * if(blob1 = ${sqlText(funnel.costEvent)}, double4, 0.0)), 4) AS cost_usd`);
  }
  return `SELECT ${columns.join(', ')} FROM ${dataset} WHERE ${where}`;
}

/** The step counts as lines for the report: count, and the share of the step before. */
export function funnelLines(funnel: Funnel, row: Record<string, unknown> | undefined): string[] {
  const counts = funnel.steps.map((_, i) => Number(row?.[`step_${i + 1}`]) || 0);
  const lines = funnel.steps.map((step, i) => {
    const before = counts[i - 1];
    const rate = i === 0 ? '' : before ? ` (${Math.round((100 * counts[i]!) / before)}% of the step before)` : ' (nobody at the step before)';
    return `  ${i + 1}. ${step.name}: ${Math.round(counts[i]!)}${rate}`;
  });
  if (funnel.costEvent) lines.push(`  Cost of "${funnel.costEvent}": $${(Number(row?.cost_usd) || 0).toFixed(2)}`);
  return lines;
}
