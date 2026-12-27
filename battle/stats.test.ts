import { expect, test } from 'bun:test';
import type { Metrics } from '../src/types';
import { checkLoad } from './gate';
import { battleErrorsNotFound } from './scenarios/errors';
import { compareRuns, fastestGroup, overallRuns, type MeasuredRow } from './stats';

test('a difference smaller than the noise is a tie', () => {
  const values = new Map([
    ['burger', [121_150, 120_701, 119_619]],
    ['elysia2', [120_827, 120_929, 121_899]],
    ['hono5', [110_412, 109_694, 110_042]],
    ['bun', [130_000, 130_000, 130_000]],
  ] as const) as never;
  expect(fastestGroup(values)).toEqual(['elysia2', 'burger']);
});

test('a steady difference is not a tie, and one run proves nothing', () => {
  const { diff, margin } = compareRuns([99, 98.9, 99.1], [100, 100, 100]);
  expect(diff).toBeCloseTo(-1);
  expect(margin).toBeCloseTo(0.248, 2);
  expect(compareRuns([50], [100]).margin).toBe(Infinity);
});

test('the average skips a scenario when any contestant failed a run of it', () => {
  const row = (scenarioId: string, contestant: string, value?: number) =>
    ({
      scenarioId,
      contestant,
      run: 0,
      failed: value === undefined,
      ...(value !== undefined && { metrics: { requestsPerSec: value } }),
    }) as MeasuredRow;
  const { values, scenarios } = overallRuns([
    row('a', 'burger', 10),
    row('a', 'hono5', 20),
    row('b', 'burger', 1000),
    row('b', 'hono5'),
  ]);
  expect(scenarios).toEqual(['a']);
  expect(values.get('burger')).toEqual([10]);
});

test('wrong statuses and dropped requests fail a measurement', () => {
  const metrics = (codes: Partial<Record<string, number>>, dropped = 0) =>
    ({
      statusCounts: { '1xx': 0, '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0, ...codes },
      totalRequests: Object.values(codes).reduce<number>((a, b) => a + (b ?? 0), 0),
      dropped,
    }) as unknown as Metrics;
  expect(checkLoad(battleErrorsNotFound, metrics({ '4xx': 10_000 }))).toBeNull();
  expect(checkLoad(battleErrorsNotFound, metrics({ '4xx': 10_000 }, 5))).toBeNull();
  expect(checkLoad(battleErrorsNotFound, metrics({ '4xx': 9_999, '5xx': 1 }))).toContain('1 x 5xx');
  expect(checkLoad(battleErrorsNotFound, metrics({ '4xx': 10_000 }, 50))).toContain('no response');
});
