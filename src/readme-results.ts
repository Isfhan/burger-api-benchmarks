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
import { compareRuns, fastestGroup, mean, overallRuns, runSpread, scenarioRuns } from '../battle/stats';
import { CONTESTANT_LABEL, CONTESTANT_ORDER, type ContestantName } from '../battle/types';

const REPORTS = 'reports/battle';
const START = '<!-- RESULTS:START -->';
const END = '<!-- RESULTS:END -->';

interface BattleRow {
  scenarioId: string;
  /** Missing in reports made before compiled builds existed. */
  build?: 'jit' | 'aot';
  contestant: ContestantName;
  run: number;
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
    // A run with `--target` leaves frameworks out, so it is not a full battle.
    const names = new Set(json.results.map((r) => r.contestant));
    const all = CONTESTANT_ORDER.every((c) => c === 'bun' || names.has(c));
    if (all && [...ids].every((id) => seen.has(id))) return `${REPORTS}/${d}`;
  }
  throw new Error('No full battle report found. Run `bun run battle` first.');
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
const present = CONTESTANT_ORDER.filter((c) => json.results.some((r) => r.contestant === c));
const scenarios = battleScenarios.map((s) => s.id).filter((id) => json.results.some((r) => r.scenarioId === id));
const rows = json.results.filter((r) => present.includes(r.contestant) && scenarios.includes(r.scenarioId));

const { values: overall, scenarios: complete } = overallRuns(rows);
if (complete.length === 0) throw new Error(`${dir} has no scenario that every contestant passed.`);
const group = fastestGroup(overall);
const fastest = overall.get(group[0]!)!;
const spread = runSpread(rows);
const label = (c: ContestantName) => (c === 'burger' ? `**${CONTESTANT_LABEL[c]}**` : CONTESTANT_LABEL[c]);

function overallRow(c: ContestantName, runs: number[]): string {
  const { diff, margin } = compareRuns(runs, fastest);
  const range = Number.isFinite(margin) ? ` ± ${margin.toFixed(1)}` : '';
  const versus = runs === fastest ? '—' : `${diff > 0 ? '+' : ''}${diff.toFixed(1)}%${range}`;
  let result = 'slower';
  if (c === 'bun') result = 'the limit, not ranked';
  else if (json.runs < 2) result = 'needs more runs';
  else if (group.includes(c)) result = group.length > 1 ? 'tie for fastest' : 'fastest';
  return `| ${label(c)} | ${fmt(mean(runs))} | ${fmt(Math.min(...runs))} to ${fmt(Math.max(...runs))} | ${versus} | ${result} |`;
}

const m = json.meta;
const removed = json.results.length > rows.length;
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
    (json.runs > 1
      ? `The same test moved by ${spread.median.toFixed(1)}% between runs in the middle case and ${spread.max.toFixed(1)}% in the worst.`
      : 'One run cannot show how much results move.') +
    `${failedNote} ` +
    `Full tables with latency, startup and memory: [battle report](${dir}/summary.md).${removedNote}`,
  '',
  `**HTTP battle** (requests per second over real HTTP, average of ${complete.length} scenarios, higher is better)`,
  '',
  '| Framework | req/s | Slowest to fastest run | vs fastest | Result |',
  '|---|---:|---:|---:|---|',
  ...[...overall].sort((a, b) => mean(b[1]) - mean(a[1])).map(([c, runs]) => overallRow(c, runs)),
  '',
  '"±" is the 95% range. A tie means the runs cannot separate the frameworks: the real difference could be zero.',
  '',
  '<details>',
  '<summary>Per scenario (req/s, bold = fastest or tied for it)</summary>',
  '',
  `| Scenario | ${present.map((c) => CONTESTANT_LABEL[c]).join(' | ')} |`,
  `|---|${present.map(() => '---:').join('|')}|`,
  ...scenarios.map((id) => {
    const values = scenarioRuns(rows, id);
    const top = json.runs > 1 ? fastestGroup(values) : [];
    const cells = present.map((c) => {
      const runs = values.get(c);
      if (!runs) return 'FAIL';
      return top.includes(c) ? `**${fmt(mean(runs))}**` : fmt(mean(runs));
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
if (json.runs < 5) {
  console.log(`Only ${json.runs} run(s): use --runs 10 for a result that can separate close frameworks.`);
}
console.log(`Commit it with the report: git add -f ${dir}/summary.md ${dir}/summary.json`);
