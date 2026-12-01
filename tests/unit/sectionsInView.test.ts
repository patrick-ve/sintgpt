import { describe, expect, it } from 'vitest';
import { sectionsInView } from '../../utils/sectionsInView';

describe('sectionsInView', () => {
  it('marks nothing while the reader is above the first heading', () => {
    expect(sectionsInView([900, 1800, 2600], 3400, 800)).toEqual([false, false, false]);
  });

  it('marks the section whose heading is on the screen', () => {
    expect(sectionsInView([300, 1200, 2000], 2800, 800)).toEqual([true, false, false]);
  });

  it('marks a section whose heading scrolled away while its text is on the screen', () => {
    expect(sectionsInView([-500, 1200, 2000], 2800, 800)).toEqual([true, false, false]);
  });

  it('marks two sections when the screen shows the end of one and the start of the next', () => {
    expect(sectionsInView([-500, 400, 2000], 2800, 800)).toEqual([true, true, false]);
  });

  it('does not mark a section that shows only a few pixels', () => {
    // After a click on a contents link the heading sits 24 px below the top.
    expect(sectionsInView([-900, 24, 1500], 2800, 800)).toEqual([false, true, false]);
    // The next heading just came up at the bottom of the screen.
    expect(sectionsInView([-900, 24, 780], 2800, 800)).toEqual([false, true, false]);
  });

  it('ends the last section at the end of the text', () => {
    expect(sectionsInView([-3000, -2000, -900], -100, 800)).toEqual([false, false, false]);
    expect(sectionsInView([-3000, -2000, -900], 300, 800)).toEqual([false, false, true]);
  });
});
