import { describe, expect, it } from 'vitest';
import { FUNNELS, funnelLines, funnelQuery, stepCondition } from '../../scripts/funnels';
import { CLIENT_EVENTS, SERVER_EVENTS } from '../../utils/analyticsEvents';

describe('funnels', () => {
  it('only use events that the site writes', () => {
    const known = new Set<string>([...CLIENT_EVENTS, ...SERVER_EVENTS]);
    for (const funnel of FUNNELS) {
      for (const step of funnel.steps) {
        for (const event of step.events) expect(known.has(event), `${funnel.id}: ${event}`).toBe(true);
      }
      if (funnel.costEvent) expect(known.has(funnel.costEvent)).toBe(true);
    }
  });

  it('have unique ids and the general funnel first', () => {
    expect(FUNNELS[0]?.id).toBe('visit');
    expect(new Set(FUNNELS.map(f => f.id)).size).toBe(FUNNELS.length);
  });

  it('turn a step into one SQL condition', () => {
    expect(stepCondition({ name: 'x', hint: 'server', events: ['Payment verified'], details: ['return'], tier: 'gezin' }))
      .toBe("blob1 IN ('Payment verified') AND blob9 IN ('return') AND blob17 = 'gezin'");
    expect(stepCondition({ name: 'x', hint: 'browser', events: ['No poems left'], detailPrefix: 'free' }))
      .toBe("blob1 IN ('No poems left') AND blob9 LIKE 'free%'");
    expect(stepCondition({ name: 'x', hint: 'browser', events: ['Page view'], paths: ['/g/:id', "/it's"] }))
      .toBe("blob1 IN ('Page view') AND blob2 IN ('/g/:id', '/it''s')");
  });

  it('query a column per step, and the cost', () => {
    const preview = FUNNELS.find(f => f.id === 'preview')!;
    const sql = funnelQuery(preview, 'sintgpt_events', 'timestamp > 0');
    expect(sql).toContain('AS step_1');
    expect(sql).toContain(`AS step_${preview.steps.length}`);
    expect(sql).toContain("if(blob1 = 'Poem preview', double4, 0.0)), 4) AS cost_usd");
    expect(sql).toMatch(/FROM sintgpt_events WHERE timestamp > 0$/);
  });

  it('print each step with the share of the step before', () => {
    const preview = FUNNELS.find(f => f.id === 'preview')!;
    const lines = funnelLines(preview, { step_1: '40', step_2: 20, step_3: 0, step_4: '2', step_5: 1, cost_usd: 1.234 });
    expect(lines[0]).toBe(`  1. ${preview.steps[0]!.name}: 40`);
    expect(lines[1]).toContain(': 20 (50% of the step before)');
    expect(lines[3]).toContain(': 2 (nobody at the step before)');
    expect(lines[4]).toContain(': 1 (50% of the step before)');
    expect(lines.at(-1)).toBe('  Cost of "Poem preview": $1.23');
  });
});
