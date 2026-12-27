import type { Metrics } from '../src/types';
import type { BattleScenario, BattleTarget } from './types';

/** The `fetch` options for a target. */
export function requestInit(target: BattleTarget): RequestInit {
  return {
    method: target.method,
    ...(target.headers && { headers: target.headers }),
    ...(target.body !== undefined && { body: target.body }),
  };
}

/**
 * Performs one request for the correctness gate and returns its response.
 * The HTTP battle passes a `fetch()`-based implementation; the overhead
 * benchmark passes the contestant's in-process handler. The checks below are
 * shared so both gates stay identical.
 */
export type GateRequest = (target: BattleTarget) => Promise<Response>;

/**
 * Correctness gate: sends the scenario target once and compares status,
 * content-type prefix and body to the scenario's `expect`. Returns a failure
 * reason or `null` when the response matches.
 */
export async function checkExpectation(
  scenario: BattleScenario,
  request: GateRequest,
): Promise<string | null> {
  const expect = scenario.expect;
  let res: Response;
  try {
    res = await request(scenario.target);
  } catch (error) {
    return `request failed: ${(error as Error).message}`;
  }

  if (res.status !== expect.status) {
    return `status ${res.status}, expected ${expect.status}`;
  }
  if (expect.contentType) {
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.startsWith(expect.contentType)) {
      return `content-type "${contentType}", expected prefix "${expect.contentType}"`;
    }
  }
  if ('json' in expect) {
    let actual: unknown;
    try {
      actual = await res.json();
    } catch (error) {
      return `response body is not JSON: ${(error as Error).message}`;
    }
    if (!Bun.deepEquals(actual, expect.json)) {
      return `body ${JSON.stringify(actual)}, expected ${JSON.stringify(expect.json)}`;
    }
  } else if (expect.text !== undefined) {
    const actual = await res.text();
    if (actual !== expect.text) {
      return `body "${actual}", expected "${expect.text}"`;
    }
  }
  return null;
}

/** Sends the scenario's invalid probe (if any) and requires a 4xx response. */
export async function checkInvalidProbe(
  scenario: BattleScenario,
  request: GateRequest,
): Promise<string | null> {
  const probe = scenario.invalidProbe;
  if (!probe) return null;
  let res: Response;
  try {
    res = await request({
      method: scenario.target.method,
      path: scenario.target.path,
      headers: scenario.target.headers,
      body: probe.body,
    });
  } catch (error) {
    return `invalid request failed: ${(error as Error).message}`;
  }
  await res.text().catch(() => '');
  const [min, max] = probe.expectStatusRange;
  if (res.status < min || res.status > max) {
    return `invalid body returned ${res.status}, expected ${min}-${max}`;
  }
  return null;
}

/** A few lost connections are normal at full load; more than this is a failure. */
const MAX_DROPPED = 0.001;

/**
 * Checks what came back during the load itself. Every response must have the
 * expected status class, and almost no request may be dropped.
 */
export function checkLoad(scenario: BattleScenario, metrics: Metrics): string | null {
  const expected = `${Math.floor(scenario.expect.status / 100)}xx`;
  const wrong = Object.entries(metrics.statusCounts ?? {}).filter(
    ([name, count]) => name !== expected && count > 0,
  );
  if (wrong.length) {
    const list = wrong.map(([name, count]) => `${count} x ${name}`).join(', ');
    return `wrong status under load: ${list}, expected only ${expected}`;
  }
  if (metrics.totalRequests === 0) return 'no response under load';
  const dropped = metrics.dropped ?? 0;
  if (dropped / (metrics.totalRequests + dropped) > MAX_DROPPED) {
    return `${dropped} requests got no response under load`;
  }
  return null;
}
