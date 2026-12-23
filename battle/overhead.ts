import { battleScenarios } from './registry';
import { collectMetadata } from '../src/system';
import { collectFrameworkVersions } from './versions';
import {
  renderOverheadComparison,
  writeOverheadReport,
  type OverheadConfig,
  type OverheadResult,
} from './overhead-report';
import {
  compileContestants,
  requireAotSupport,
  type CompiledContestants,
} from './compile';
import {
  BUILD_LABEL,
  CONTESTANT_LABEL,
  CONTESTANT_ORDER,
  type BattleScenario,
  type BuildMode,
  type ContestantName,
} from './types';

const WORKER_SCRIPT = import.meta.dir + '/overhead-worker.ts';
const WORKER_TIMEOUT_MS = 600_000;

interface CliOptions {
  selector?: string;
  targets: ContestantName[];
  config: OverheadConfig;
  aot: boolean;
}

const VALID_CONTESTANTS = new Set<string>(CONTESTANT_ORDER);

function parseArgs(argv: string[]): CliOptions {
  let iterations = 300_000;
  let warmup = 50_000;
  let rounds = 5;
  let aot = false;
  let targets: ContestantName[] | undefined;
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--iterations') {
      iterations = Number(argv[++i]);
    } else if (arg.startsWith('--iterations=')) {
      iterations = Number(arg.slice('--iterations='.length));
    } else if (arg === '--warmup') {
      warmup = Number(argv[++i]);
    } else if (arg.startsWith('--warmup=')) {
      warmup = Number(arg.slice('--warmup='.length));
    } else if (arg === '--rounds') {
      rounds = Number(argv[++i]);
    } else if (arg.startsWith('--rounds=')) {
      rounds = Number(arg.slice('--rounds='.length));
    } else if (arg === '--aot') {
      aot = true;
    } else if (arg === '--target') {
      targets = parseTargets(argv[++i] ?? '');
    } else if (arg.startsWith('--target=')) {
      targets = parseTargets(arg.slice('--target='.length));
    } else {
      positionals.push(arg);
    }
  }

  for (const [name, value] of [
    ['--iterations', iterations],
    ['--warmup', warmup],
    ['--rounds', rounds],
  ] as const) {
    if (!Number.isInteger(value) || value < 1) {
      console.error(`Invalid ${name} "${value}". Expected a positive integer.`);
      process.exit(1);
    }
  }

  return {
    selector: positionals[0],
    targets: targets ?? CONTESTANT_ORDER.filter((c) => c !== 'express'),
    config: { iterations, warmup, rounds },
    aot,
  };
}

function parseTargets(value: string): ContestantName[] {
  const names = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (names.length === 0) {
    console.error('--target requires at least one contestant name.');
    process.exit(1);
  }
  for (const name of names) {
    if (!VALID_CONTESTANTS.has(name)) {
      console.error(
        `Unknown target "${name}". Valid targets: ${CONTESTANT_ORDER.join(', ')}`,
      );
      process.exit(1);
    }
  }
  return names as ContestantName[];
}

function selectScenarios(selector?: string): BattleScenario[] {
  if (!selector) return battleScenarios;
  if (battleScenarios.some((s) => s.group === selector)) {
    return battleScenarios.filter((s) => s.group === selector);
  }
  const one = battleScenarios.find((s) => s.id === selector);
  if (one) return [one];
  console.error(`Unknown battle scenario or group: "${selector}"`);
  process.exit(1);
}

/** A timeout promise that never keeps the parent process alive by itself. */
function timeoutAfter(ms: number): Promise<'timeout'> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve('timeout'), ms);
    timer.unref?.();
  });
}

/** Runs one contestant in its own process and returns its measured result. */
async function runContestant(
  scenario: BattleScenario,
  contestant: ContestantName,
  config: OverheadConfig,
  build: BuildMode,
  compiled: CompiledContestants | undefined,
): Promise<OverheadResult> {
  let command = [process.execPath, WORKER_SCRIPT];
  if (build === 'aot') {
    const program = compiled!.get(contestant)!;
    if ('error' in program) {
      return failedResult(scenario, contestant, config, build, program.error);
    }
    command = [program.path];
  }
  const child = Bun.spawn(
    [
      ...command,
      scenario.id,
      contestant,
      String(config.iterations),
      String(config.warmup),
      String(config.rounds),
    ],
    {
      stdout: 'pipe',
      stderr: 'inherit',
      env: { ...process.env, NODE_ENV: 'production' },
    },
  );

  try {
    const outcome = await Promise.race([
      new Response(child.stdout)
        .text()
        .then((text) => ({ kind: 'text' as const, text })),
      timeoutAfter(WORKER_TIMEOUT_MS).then(() => ({ kind: 'timeout' as const })),
    ]);
    if (outcome.kind === 'timeout') {
      child.kill();
      await child.exited.catch(() => {});
      return failedResult(scenario, contestant, config, build, 'timed out');
    }
    await child.exited;
    const text = outcome.text;

    for (const line of text.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('OVERHEAD_RESULT ')) {
        const result = JSON.parse(trimmed.slice('OVERHEAD_RESULT '.length));
        return { ...result, build } as OverheadResult;
      }
      if (trimmed.startsWith('OVERHEAD_FAIL ')) {
        return failedResult(
          scenario,
          contestant,
          config,
          build,
          trimmed.slice('OVERHEAD_FAIL '.length),
        );
      }
    }
    return failedResult(scenario, contestant, config, build, 'no result reported');
  } catch (error) {
    child.kill();
    await child.exited.catch(() => {});
    return failedResult(scenario, contestant, config, build, `error: ${(error as Error).message}`);
  }
}

function failedResult(
  scenario: BattleScenario,
  contestant: ContestantName,
  config: OverheadConfig,
  build: BuildMode,
  reason: string,
): OverheadResult {
  return {
    scenarioId: scenario.id,
    group: scenario.group,
    description: scenario.description,
    contestant,
    build,
    iterations: config.iterations,
    warmup: config.warmup,
    rounds: [],
    meanOpsPerSec: 0,
    minOpsPerSec: 0,
    maxOpsPerSec: 0,
    meanNsPerOp: 0,
    failed: true,
    reason,
  };
}

const { selector, targets, config, aot } = parseArgs(process.argv.slice(2));
if (aot) requireAotSupport();
if (targets.every((target) => target === 'express')) {
  console.error('No measurable targets selected — Express is not fetch-based.');
  process.exit(1);
}
const selected = selectScenarios(selector);

console.log(
  `BurgerAPI Overhead — ${selected.length} scenario(s) · ${config.warmup.toLocaleString('en-US')} warm-up + ${config.rounds}×${config.iterations.toLocaleString('en-US')} iterations · targets: ${targets.join(', ')}`,
);
if (targets.includes('express')) {
  console.log('Express is not fetch-based — skipped (it has no in-process Request → Response handler).\n');
}

const measured = targets.filter((target) => target !== 'express');
const compiled = aot ? await compileContestants('overhead', measured) : undefined;
const builds: BuildMode[] = aot ? ['jit', 'aot'] : ['jit'];

const results: OverheadResult[] = [];
for (const scenario of selected) {
  console.log(`\n▶ ${scenario.id}`);
  console.log(`  ${scenario.description}`);
  for (const contestant of measured) {
    for (const build of builds) {
      const result = await runContestant(scenario, contestant, config, build, compiled);
      results.push(result);
      const label = (
        CONTESTANT_LABEL[contestant] + (aot ? ` · ${BUILD_LABEL[build]}` : '')
      ).padEnd(9);
      if (result.failed) {
        console.log(`  ${label} → FAIL ${result.reason}`);
      } else {
        console.log(
          `  ${label} → ${Math.round(result.meanOpsPerSec).toLocaleString('en-US')} ops/s, ${result.meanNsPerOp.toFixed(0)} ns/op`,
        );
      }
    }
  }
}

const meta = await collectMetadata('overhead');
const versions = await collectFrameworkVersions();
const dir = await writeOverheadReport(meta, config, results, versions);
if (aot) {
  console.log(`\nNormal vs compiled (ns per request, lower is better)\n\n${renderOverheadComparison(results)}`);
}
console.log(`\nOverhead report written to ${dir}/`);
