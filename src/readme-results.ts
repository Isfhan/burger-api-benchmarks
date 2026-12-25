/**
 * Rewrites the "Latest results" block of README.md (between the
 * RESULTS:START / RESULTS:END markers) from a battle report.
 *
 *   bun run readme                          # newest full battle
 *   bun run readme reports/battle/<dir>     # a specific one
 *
 * A full battle covers every scenario, so quick single-scenario checks are
 * never picked. The overhead table is added only when the newest overhead
 * report measured the same BurgerAPI commit as the battle.
 */
import { readdirSync, existsSync } from 'node:fs';
import { battleScenarios } from '../battle/registry';
import { CONTESTANT_LABEL, CONTESTANT_ORDER, type ContestantName } from '../battle/types';

const REPORTS = 'reports/battle';
const START = '<!-- RESULTS:START -->';
const END = '<!-- RESULTS:END -->';

interface BattleRow {
  scenarioId: string;
  /** Missing in reports made before compiled builds existed. */
  build?: 'jit' | 'aot';
  contestant: ContestantName;
  failed: boolean;
  metrics?: { requestsPerSec: number };
}
interface BattleJson {
  meta: Record<string, string | number | boolean>;
  versions: Record<string, string>;
  runs: number;
  pin?: string;
  results: BattleRow[];
}
interface OverheadRow {
  scenarioId: string;
  build?: 'jit' | 'aot';
  contestant: ContestantName;
  meanNsPerOp?: number;
  failed?: boolean;
}

const readJson = async <T>(path: string): Promise<T> => (await Bun.file(path).json()) as T;
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const dirs = (prefix: (d: string) => boolean) =>
  readdirSync(REPORTS)
    .filter((d) => prefix(d) && existsSync(`${REPORTS}/${d}/summary.json`))
    .sort()
    .reverse();

async function pickBattle(arg?: string): Promise<string> {
  if (arg) return arg.replace(/\/$/, '');
  const ids = new Set(battleScenarios.map((s) => s.id));
  for (const d of dirs((d) => !d.startsWith('overhead-'))) {
    const json = await readJson<BattleJson>(`${REPORTS}/${d}/summary.json`);
    const seen = new Set(json.results.map((r) => r.scenarioId));
    if ([...ids].every((id) => seen.has(id))) return `${REPORTS}/${d}`;
  }
  throw new Error('No full battle report found. Run `bun run battle` first.');
}

/** Mean req/s per scenario and contestant over all runs; NaN when any run failed. */
function battleMeans(rows: BattleRow[]) {
  const sums = new Map<string, { total: number; n: number; failed: boolean }>();
  for (const r of rows) {
    const key = `${r.scenarioId}|${r.contestant}`;
    const cell = sums.get(key) ?? { total: 0, n: 0, failed: false };
    if (r.failed || !r.metrics) cell.failed = true;
    else {
      cell.total += r.metrics.requestsPerSec;
      cell.n++;
    }
    sums.set(key, cell);
  }
  const mean = (scenario: string, c: ContestantName) => {
    const cell = sums.get(`${scenario}|${c}`);
    return !cell || cell.failed || cell.n === 0 ? NaN : cell.total / cell.n;
  };
  return mean;
}

async function overheadBlock(commit: unknown): Promise<string> {
  const latest = dirs((d) => d.startsWith('overhead-'))[0];
  if (!latest) return '';
  const path = `${REPORTS}/${latest}/summary.json`;
  const json = await readJson<{ meta: Record<string, unknown>; results: OverheadRow[] }>(path);
  if (json.meta.burgerApiCommit !== commit) return '';
  const byC = new Map<ContestantName, number[]>();
  for (const r of json.results) {
    if (r.build === 'aot' || r.failed || r.meanNsPerOp === undefined) continue;
    (byC.get(r.contestant) ?? byC.set(r.contestant, []).get(r.contestant)!).push(r.meanNsPerOp);
  }
  const rows = [...byC]
    .map(([c, v]) => [c, v.reduce((a, b) => a + b, 0) / v.length] as const)
    .sort((a, b) => a[1] - b[1])
    .map(([c, v]) => `| ${c === 'burger' ? `**${CONTESTANT_LABEL[c]}**` : CONTESTANT_LABEL[c]} | ${fmt(v)} |`);
  return [
    '',
    '**In-process overhead** (nanoseconds per request through the fetch handler, no network, lower is better):',
    `[overhead report](${REPORTS}/${latest}/summary.md)`,
    '',
    '| Framework | ns per request |',
    '|---|---:|',
    ...rows,
  ].join('\n');
}

const dir = await pickBattle(process.argv[2]);
const json = await readJson<BattleJson>(`${dir}/summary.json`);
// The README table shows normal runs only.
json.results = json.results.filter((r) => r.build !== 'aot');
const mean = battleMeans(json.results);
const present = CONTESTANT_ORDER.filter((c) => json.results.some((r) => r.contestant === c));
const scenarios = battleScenarios.map((s) => s.id).filter((id) => json.results.some((r) => r.scenarioId === id));
// Averages use only scenarios every contestant passed, so they compare fairly.
const complete = scenarios.filter((id) => present.every((c) => !Number.isNaN(mean(id, c))));

const overall = present
  .map((c) => {
    const avg = complete.reduce((a, id) => a + mean(id, c), 0) / complete.length;
    const wins = complete.filter((id) => present.every((o) => mean(id, c) >= mean(id, o))).length;
    return { c, avg, wins };
  })
  .sort((a, b) => b.avg - a.avg);
const best = overall[0]!.avg;
const label = (c: ContestantName) => (c === 'burger' ? `**${CONTESTANT_LABEL[c]}**` : CONTESTANT_LABEL[c]);

const m = json.meta;
const removed = json.results.some((r) => !CONTESTANT_ORDER.includes(r.contestant));
const removedNote = removed
  ? ' That report also covers frameworks that have since been removed from the battle.'
  : '';
const failedNote =
  complete.length < scenarios.length
    ? ` ${scenarios.length - complete.length} scenario(s) failed for at least one framework and are left out of the averages.`
    : '';
const lines = [
  START,
  `Measured on ${m.date} on ${m.os === 'win32' ? 'Windows' : m.os}, ${String(m.cpu).replace(/\(R\)|\(TM\)/g, '')}, Bun ${m.bunVersion}, BurgerAPI ${m.burgerApiVersion} (\`${m.burgerApiCommit}\`${m.burgerApiDirty ? ', uncommitted changes' : ''}). ` +
    `${json.runs} run${json.runs > 1 ? 's' : ''} per contestant${json.pin ? `, server and load generator on separate CPUs (${json.pin})` : ''}. ` +
    `One test can move by about 3% between runs, so look at the average first.${failedNote} ` +
    `Full tables with latency, startup and memory: [battle report](${dir}/summary.md).${removedNote}`,
  '',
  `**HTTP battle** (requests per second over real HTTP, average of ${complete.length} scenarios, higher is better)`,
  '',
  '| Framework | req/s | vs fastest | Scenario wins |',
  '|---|---:|---:|---:|',
  ...overall.map(
    ({ c, avg, wins }) =>
      `| ${label(c)} | ${fmt(avg)} | ${avg === best ? '—' : `${(((avg - best) / best) * 100).toFixed(1)}%`} | ${wins} |`,
  ),
  '',
  '<details>',
  '<summary>Per scenario (req/s, best in bold)</summary>',
  '',
  `| Scenario | ${present.map((c) => CONTESTANT_LABEL[c]).join(' | ')} |`,
  `|---|${present.map(() => '---:').join('|')}|`,
  ...scenarios.map((id) => {
    const top = Math.max(...present.map((c) => mean(id, c)).filter((v) => !Number.isNaN(v)));
    const cells = present.map((c) => {
      const v = mean(id, c);
      if (Number.isNaN(v)) return 'FAIL';
      return v === top ? `**${fmt(v)}**` : fmt(v);
    });
    return `| ${id} | ${cells.join(' | ')} |`;
  }),
  '',
  '</details>',
  ...[await overheadBlock(m.burgerApiCommit)].filter(Boolean),
  END,
];

const readme = await Bun.file('README.md').text();
const a = readme.indexOf(START);
const b = readme.indexOf(END);
if (a === -1 || b === -1) throw new Error('README.md is missing the RESULTS markers.');
await Bun.write('README.md', readme.slice(0, a) + lines.join('\n') + readme.slice(b + END.length));
console.log(`README results updated from ${dir}`);
console.log(`Commit it with the report: git add -f ${dir}/summary.md ${dir}/summary.json`);
