import type { BenchConfig, Metrics, ReportMeta } from '../src/types';
import type { BenchmarkEngine } from '../src/engine/types';
import { getEngine } from '../src/engine';
import { checkExpectation, checkInvalidProbe, checkLoad, requestInit } from './gate';
import { compileContestants, type CompiledContestants } from './compile';
import {
  BUILD_LABEL,
  CONTESTANT_ORDER,
  CONTESTANT_LABEL,
  type BattleScenario,
  type BuildMode,
  type ContestantName,
} from './types';
import { pinProcess, type PinPlan } from '../src/affinity';

const BASE_PORT = 5300;
const PORT_RANGE = 100;
const SERVER_SCRIPT = import.meta.dir + '/server.ts';

export interface BattleRunOptions {
  profile: string;
  runs: number;
  seed: number;
  /** Contestants to run. Defaults to all of them. */
  targets?: ContestantName[] | undefined;
  /** Also run every contestant as a compiled executable. */
  aot?: boolean | undefined;
  /** Server/load-generator CPU split. Unpinned when absent. */
  pin?: PinPlan | undefined;
}

/** One measured result for a single contestant of a battle scenario. */
export interface BattleResult {
  scenarioId: string;
  group: string;
  description: string;
  contestant: ContestantName;
  build: BuildMode;
  run: number;
  metrics?: Metrics | undefined;
  startupMs?: number | undefined;
  rssBytes?: number | undefined;
  failed: boolean;
  reason?: string | undefined;
}

/** Everything a battle run produced: results, plus the noise-control settings. */
export interface BattleOutcome {
  results: BattleResult[];
  seed: number;
  runs: number;
  /** CPU split label when pinned. */
  pin?: string | undefined;
}

/** Deterministic PRNG (mulberry32) so `--seed N` reproduces the run order. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle using the seeded PRNG. */
function shuffled<T>(items: T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A line-oriented view of a child's stdout, safe to wait on repeatedly. */
interface ServerStream {
  waitForLine(match: (line: string) => boolean, timeoutMs: number): Promise<string | null>;
}

function captureLines(proc: ReturnType<typeof Bun.spawn>): ServerStream {
  const stdout = proc.stdout;
  if (!stdout || typeof stdout === 'number') {
    proc.kill();
    throw new Error('Could not capture battle server output');
  }
  const reader = stdout.getReader();
  const decoder = new TextDecoder();
  const lines: string[] = [];
  let buf = '';
  let ended = false;
  // Resolved on new output, so startup is timed exactly and not to the next poll.
  let output = Promise.withResolvers<void>();
  const notify = () => {
    output.resolve();
    output = Promise.withResolvers<void>();
  };

  void (async () => {
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf('\n')) !== -1) {
          lines.push(buf.slice(0, idx).trim());
          buf = buf.slice(idx + 1);
        }
        notify();
      }
    } catch {
      /* stream closed */
    } finally {
      ended = true;
      notify();
    }
  })();

  return {
    async waitForLine(match, timeoutMs) {
      const deadline = Date.now() + timeoutMs;
      while (true) {
        const idx = lines.findIndex(match);
        if (idx !== -1) return lines.splice(idx, 1)[0];
        const left = deadline - Date.now();
        if (ended || left <= 0) return null;
        await Promise.race([output.promise, Bun.sleep(left)]);
      }
    },
  };
}

/**
 * Correctness gate: sends the scenario target once and compares status,
 * content-type prefix and body to the scenario's `expect`. Returns a failure
 * reason or `null` when the response matches.
 */
async function checkExpectationOverHttp(
  scenario: BattleScenario,
  url: string,
): Promise<string | null> {
  return checkExpectation(scenario, (target) =>
    fetch(url, requestInit(target)),
  );
}

/** Sends the scenario's invalid probe (if any) and requires a 4xx response. */
async function checkInvalidProbeOverHttp(
  scenario: BattleScenario,
  url: string,
): Promise<string | null> {
  return checkInvalidProbe(scenario, (target) =>
    fetch(url, requestInit(target)),
  );
}

/** Asks the server process for its RSS over the stdin side channel. */
async function readRss(
  proc: ReturnType<typeof Bun.spawn>,
  stream: ServerStream,
): Promise<number | undefined> {
  const stdin = proc.stdin;
  if (!stdin || typeof stdin === 'number') return undefined;
  try {
    stdin.write('RSS\n');
    await stdin.flush();
  } catch {
    return undefined;
  }
  const line = await stream.waitForLine((l) => l.startsWith('RSS '), 2000);
  if (!line) return undefined;
  const bytes = Number(line.slice(4));
  return Number.isFinite(bytes) ? bytes : undefined;
}

/**
 * Loads a new executable for one second. On Windows its first run under load
 * reports up to 150 MB of extra memory; every later run does not.
 */
async function breakIn(
  engine: BenchmarkEngine,
  path: string,
  name: ContestantName,
  scenario: BattleScenario,
  port: number,
): Promise<void> {
  const child = Bun.spawn([path, scenario.id, name, String(port)], {
    stdin: 'pipe',
    stdout: 'pipe',
    stderr: 'inherit',
    env: { ...process.env, NODE_ENV: 'production' },
  });
  try {
    const ready = await captureLines(child).waitForLine(
      (line) => line.includes('BENCH_SERVER_READY'),
      15000,
    );
    // A program that does not start is reported by its measured run.
    if (!ready) return;
    const { method, path: route, body, headers } = scenario.target;
    await engine.run({
      url: `http://localhost:${port}${route}`,
      method,
      body,
      headers,
      connections: 128,
      durationSec: 1,
      timeoutSec: 15,
    });
  } finally {
    child.kill();
    await child.exited;
  }
}

/**
 * Runs the selected battle scenarios. For each scenario every contestant is
 * started on its own port, checked against the scenario expectation, warmed up,
 * measured with the shared Bombardier engine, asked for its RSS, then stopped.
 * Contestant order is shuffled per scenario with a seeded Fisher-Yates shuffle.
 */
export async function runBattle(
  scenarios: BattleScenario[],
  options: BattleRunOptions,
): Promise<BattleOutcome> {
  const config: BenchConfig = (await import(`../configs/${options.profile}.ts`)).default;
  const engine: BenchmarkEngine = getEngine();
  const rand = mulberry32(options.seed);
  const results: BattleResult[] = [];
  let portOffset = 0;
  const targets = options.targets ?? CONTESTANT_ORDER;
  const compiled: CompiledContestants | undefined = options.aot
    ? await compileContestants('server', targets)
    : undefined;
  for (const [name, program] of compiled ?? []) {
    if ('path' in program) {
      await breakIn(engine, program.path, name, scenarios[0]!, BASE_PORT + portOffset++);
    }
  }
  const builds: BuildMode[] = compiled ? ['jit', 'aot'] : ['jit'];
  const entries = builds.flatMap((build) => targets.map((name) => ({ name, build })));

  console.log(`Seed: ${options.seed} · runs: ${options.runs}`);
  if (options.pin) {
    // Children inherit this mask: every bombardier run starts on the client CPUs.
    await pinProcess(process.pid, options.pin.client);
    console.log(`CPU pinning: ${options.pin.label}`);
  }

  for (let run = 0; run < options.runs; run++) {
    for (const scenario of scenarios) {
      console.log(`\n▶ ${scenario.id}${options.runs > 1 ? ` (run ${run + 1}/${options.runs})` : ''}`);
      console.log(`  ${scenario.description}`);

      const order = shuffled(entries, rand);
      for (const { name, build } of order) {
        const label =
          CONTESTANT_LABEL[name] + (compiled ? ` · ${BUILD_LABEL[build]}` : '');
        const port = BASE_PORT + (portOffset++ % PORT_RANGE);
        const recordFailure = (reason: string, startupMs?: number) => {
          results.push({
            scenarioId: scenario.id,
            group: scenario.group,
            description: scenario.description,
            contestant: name,
            build,
            run,
            startupMs,
            failed: true,
            reason,
          });
          console.log(`  ${label.padEnd(9)} → FAIL ${reason}`);
        };

        let command = [process.execPath, SERVER_SCRIPT];
        if (build === 'aot') {
          const program = compiled!.get(name)!;
          if ('error' in program) {
            recordFailure(program.error);
            continue;
          }
          command = [program.path];
        }

        const startedAt = performance.now();
        const child = Bun.spawn(
          [...command, scenario.id, name, String(port)],
          { stdin: 'pipe', stdout: 'pipe', stderr: 'inherit', env: { ...process.env, NODE_ENV: 'production' } },
        );
        const stream = captureLines(child);

        try {
          const ready = await stream.waitForLine(
            (line) => line.includes('BENCH_SERVER_READY'),
            config.timeoutSec * 1000,
          );
          if (!ready) {
            recordFailure('server did not become ready');
            continue;
          }
          const startupMs = performance.now() - startedAt;
          if (options.pin) await pinProcess(child.pid, options.pin.server);
          const url = `http://localhost:${port}${scenario.target.path}`;

          const failure =
            (await checkExpectationOverHttp(scenario, url)) ??
            (await checkInvalidProbeOverHttp(scenario, url));
          if (failure) {
            recordFailure(failure, startupMs);
            continue;
          }

          await engine.run({
            url,
            method: scenario.target.method,
            body: scenario.target.body,
            headers: scenario.target.headers,
            connections: config.connections,
            durationSec: config.warmupSec,
            timeoutSec: config.timeoutSec,
          });

          const { metrics } = await engine.run({
            url,
            method: scenario.target.method,
            body: scenario.target.body,
            headers: scenario.target.headers,
            connections: config.connections,
            durationSec: config.durationSec,
            timeoutSec: config.timeoutSec,
          });

          const loadFailure = checkLoad(scenario, metrics);
          if (loadFailure) {
            recordFailure(loadFailure, startupMs);
            continue;
          }

          const rssBytes = await readRss(child, stream);
          results.push({
            scenarioId: scenario.id,
            group: scenario.group,
            description: scenario.description,
            contestant: name,
            build,
            run,
            metrics,
            startupMs,
            rssBytes,
            failed: false,
          });
          console.log(
            `  ${label.padEnd(9)} → ${metrics.requestsPerSec.toLocaleString()} req/s, p99 ${metrics.p99Ms} ms, start ${startupMs.toFixed(0)} ms` +
              (rssBytes ? `, RSS ${(rssBytes / 1024 / 1024).toFixed(1)} MB` : ''),
          );
        } catch (error) {
          recordFailure(`error: ${(error as Error).message}`);
        } finally {
          child.kill();
          await child.exited.catch(() => {});
        }
      }
    }
  }

  return { results, seed: options.seed, runs: options.runs, pin: options.pin?.label };
}

export type { ReportMeta };
