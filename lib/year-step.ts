// Shared by the Story Builder canvas ruler and the Timeline page's year header: at low zoom, one
// label per year overlaps into unreadable clutter. Picks the smallest "nice" year interval (1, 2,
// 5, 10, 20, 25, 50, 100, ...) whose labels land at least `minSpacingPx` apart on screen.
const NICE_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];

export function pickYearStep(pxPerYear: number, minSpacingPx = 50): number {
  if (!Number.isFinite(pxPerYear) || pxPerYear <= 0) return NICE_STEPS[NICE_STEPS.length - 1];
  for (const step of NICE_STEPS) {
    if (step * pxPerYear >= minSpacingPx) return step;
  }
  return NICE_STEPS[NICE_STEPS.length - 1];
}
