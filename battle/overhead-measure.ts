import { battleScenarios } from './registry';
import { checkExpectation, checkInvalidProbe, requestInit } from './gate';
import type { BattleTarget, Challenger, InProcessHandler } from './types';

/** Reuses one prebuilt Request object for every iteration (no body). */
async function runReuse(
  handler: InProcessHandler,
  request: Request,
  count: number,
): Promise<void> {
  for (let i = 0; i < count; i++) {
    const res = await handler(request);
    await res.text();
  }
}

/** Builds a fresh Request per iteration (a body can be read only once). */
async function runFresh(
  handler: InProcessHandler,
  requestUrl: string,
  requestInit: RequestInit,
  count: number,
): Promise<void> {
  for (let i = 0; i < count; i++) {
    const res = await handler(new Request(requestUrl, requestInit));
    await res.text();
  }
}

/**
 * Adds the `Content-Length` that every HTTP client sends. Frameworks may read
 * bodies faster with it, so leaving it out would not be a realistic request.
 */
function inProcessInit(target: BattleTarget): RequestInit {
  if (target.body === undefined) return requestInit(target);
  const length = String(Buffer.byteLength(target.body));
  return requestInit({
    ...target,
    headers: { ...target.headers, 'content-length': length },
  });
}

function fail(reason: string): never {
  console.log(`OVERHEAD_FAIL ${reason}`);
  process.exit(1);
}

/**
 * Times one contestant on one scenario and prints the result. Runs inside the
 * measured process, started as
 * `<process> <scenario> <contestant> <iterations> <warmup> <rounds>`.
 */
export async function measureScenario({ createHandler }: Challenger): Promise<void> {
  const [id, contestant, iterationsArg, warmupArg, roundsArg] = process.argv.slice(2);
  const iterations = Number(iterationsArg ?? 300000);
  const warmup = Number(warmupArg ?? 50000);
  const rounds = Number(roundsArg ?? 5);

  const scenario = battleScenarios.find((s) => s.id === id);
  if (!scenario) fail(`unknown battle scenario: ${id}`);

  const url = `http://localhost${scenario.target.path}`;
  const init = inProcessInit(scenario.target);
  // A body can be read only once, so requests with one are rebuilt every time.
  const freshInit = scenario.target.body === undefined ? undefined : init;

  try {
    const handler = await createHandler(scenario.spec);

    const gate = async (target: BattleTarget): Promise<Response> =>
      handler(
        new Request(`http://localhost${target.path}`, inProcessInit(target)),
      );
    const failure =
      (await checkExpectation(scenario, gate)) ??
      (await checkInvalidProbe(scenario, gate));
    if (failure) fail(failure);

    // Warm up so JIT state is settled before the timed rounds.
    if (freshInit) {
      await runFresh(handler, url, freshInit, warmup);
    } else {
      await runReuse(handler, new Request(url, init), warmup);
    }

    const reusedRequest = freshInit ? undefined : new Request(url, init);
    const roundOpsPerSec: number[] = [];
    const roundNsPerOp: number[] = [];

    for (let round = 0; round < rounds; round++) {
      Bun.gc(true);
      const start = performance.now();
      if (freshInit) {
        await runFresh(handler, url, freshInit, iterations);
      } else {
        await runReuse(handler, reusedRequest!, iterations);
      }
      const elapsedMs = performance.now() - start;
      roundOpsPerSec.push((iterations / elapsedMs) * 1000);
      roundNsPerOp.push((elapsedMs * 1e6) / iterations);
    }

    const mean = (values: number[]) =>
      values.reduce((sum, value) => sum + value, 0) / values.length;

    console.log(
      `OVERHEAD_RESULT ${JSON.stringify({
        scenarioId: scenario.id,
        group: scenario.group,
        description: scenario.description,
        contestant,
        iterations,
        warmup,
        rounds: roundOpsPerSec,
        meanOpsPerSec: mean(roundOpsPerSec),
        minOpsPerSec: Math.min(...roundOpsPerSec),
        maxOpsPerSec: Math.max(...roundOpsPerSec),
        meanNsPerOp: mean(roundNsPerOp),
        failed: false,
      })}`,
    );
  } catch (error) {
    fail(`error: ${(error as Error).message}`);
  }
}
