import {
  CONTESTANT_LABEL,
  CONTESTANT_ORDER,
  type BuildMode,
  type ContestantName,
} from './types';

/**
 * One row per contestant: the mean value run normally, the mean value
 * compiled, and the change. Only scenarios that passed in both count, so the
 * two means always cover the same work.
 */
export function renderComparisonRows(
  scenarioIds: string[],
  value: (build: BuildMode, id: string, contestant: ContestantName) => number | undefined,
  format: (value: number) => string,
): string {
  const lines = ['| Framework | Normal | Compiled | Change |', '|---|---:|---:|---:|'];
  for (const contestant of CONTESTANT_ORDER) {
    let jit = 0;
    let aot = 0;
    let count = 0;
    const passed: Record<BuildMode, number[]> = { jit: [], aot: [] };
    for (const id of scenarioIds) {
      const a = value('jit', id, contestant);
      const b = value('aot', id, contestant);
      if (a !== undefined) passed.jit.push(a);
      if (b !== undefined) passed.aot.push(b);
      if (a === undefined || b === undefined) continue;
      jit += a;
      aot += b;
      count++;
    }
    if (passed.jit.length + passed.aot.length === 0) continue;
    const label = CONTESTANT_LABEL[contestant];
    if (count === 0) {
      // Nothing to compare: show the side that worked, if there is one.
      const side = (values: number[]) =>
        values.length ? format(values.reduce((sum, v) => sum + v, 0) / values.length) : 'FAIL';
      lines.push(`| ${label} | ${side(passed.jit)} | ${side(passed.aot)} | — |`);
      continue;
    }
    const change = (aot / jit - 1) * 100;
    const partial = count < scenarioIds.length ? ` (${count} of ${scenarioIds.length} scenarios)` : '';
    lines.push(
      `| ${label}${partial} | ${format(jit / count)} | ${format(aot / count)} | ${change > 0 ? '+' : ''}${change.toFixed(1)}% |`,
    );
  }
  return lines.join('\n');
}
