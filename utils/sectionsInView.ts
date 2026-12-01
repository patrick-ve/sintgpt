/**
 * Which sections of a blog post are on the screen, for the contents list in
 * the margin (BlogPost.vue). A section starts at its heading and ends where
 * the next one starts; the last one ends at `end`. All values are pixels from
 * the top of the viewport (getBoundingClientRect).
 *
 * A section counts when more than `margin` pixels of it are on the screen.
 * Without the margin, a click on a contents link also marks the section above:
 * the heading lands 1.5rem below the top (scroll-margin-top), so the end of
 * the section before it is still a few pixels in view.
 */
export function sectionsInView(tops: number[], end: number, viewportHeight: number, margin = 48): boolean[] {
  return tops.map((top, index) => {
    const bottom = tops[index + 1] ?? end;
    return top < viewportHeight - margin && bottom > margin;
  });
}
