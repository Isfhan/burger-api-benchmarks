/** A framework-agnostic app the battle runner can start/stop on a port. */
export interface FrameworkApp {
  start(port: number): void | Promise<void>;
  stop(): void | Promise<void>;
}

/** A single HTTP target (endpoint) bombarded for every contestant. */
export interface BattleTarget {
  method: string;
  path: string;
  body?: string;
  headers?: Record<string, string>;
}

/**
 * A route specification shared across all contestants so each framework
 * implements the identical behavior. This keeps comparisons about framework
 * overhead, not application logic.
 */
export type BattleRouteSpec =
  | { kind: 'static'; path: string; response: unknown }
  | { kind: 'json'; path: string; response: unknown }
  | { kind: 'param'; path: string; response: unknown }
  | { kind: 'query'; path: string }
  | { kind: 'validation'; path: string }
  | { kind: 'auth-hook'; path: string; response: unknown }
  | { kind: 'not-found'; path: string }
  | { kind: 'many-routes'; count: number }
  | { kind: 'text'; path: string; text: string };

export type ContestantName =
  | 'burger'
  | 'elysia'
  | 'elysia2'
  | 'hono'
  | 'hono5'
  | 'hyper'
  | 'hyperMin'
  | 'express';

/**
 * How a contestant is run: `jit` is `bun file.ts`, `aot` is an executable made
 * by `bun compile` (machine code, compiled before it starts).
 */
export type BuildMode = 'jit' | 'aot';

export const BUILD_LABEL: Record<BuildMode, string> = {
  jit: 'normal',
  aot: 'compiled',
};

/** The ordered list of contestants, used for stable report columns. */
export const CONTESTANT_ORDER: ContestantName[] = [
  'burger',
  'elysia',
  'elysia2',
  'hono',
  'hono5',
  'hyper',
  'hyperMin',
  'express',
];

export const CONTESTANT_LABEL: Record<ContestantName, string> = {
  burger: 'BurgerAPI',
  elysia: 'Elysia',
  elysia2: 'Elysia 2',
  hono: 'Hono',
  hono5: 'Hono 5',
  hyper: 'Hyper',
  hyperMin: 'Hyper (minimal)',
  express: 'Express',
};

/** A validator used by a contestant, footnoted in the report. */
export const CONTESTANT_VALIDATOR: Record<ContestantName, string> = {
  burger: 'Zod `schema: { post: { body: z.object(...) } }`',
  elysia: 'TypeBox `t.Object({ name: t.String(), age: t.Number() })`',
  elysia2: 'TypeBox `t.Object({ name: t.String(), age: t.Number() })`',
  hono: '`@hono/zod-validator` with Zod',
  hono5: '`hono/validator` with Zod `safeParse`',
  hyper: 'Zod `{ body: z.object(...) }`',
  hyperMin: 'Zod `{ body: z.object(...) }`',
  express: 'Zod `safeParse` in the handler',
};

/**
 * Expected response for the correctness gate. The runner sends the scenario
 * target once before warm-up and requires a match; a mismatch records a failed
 * result instead of a measurement.
 */
export interface BattleExpectation {
  status: number;
  /** Prefix match against the `content-type` response header. */
  contentType?: string;
  /** Exact JSON body (deep equality). */
  json?: unknown;
  /** Exact text body. */
  text?: string;
}

/** Invalid request probe for validation scenarios (must be rejected). */
export interface BattleInvalidProbe {
  body: string;
  expectStatusRange: [number, number];
}

/**
 * A cross-framework comparison scenario. Unlike a core `Scenario` (which is
 * BurgerAPI-only), a `BattleScenario` declares one route shape that every
 * framework implements, the target hit on each, and the response it must return.
 */
export interface BattleScenario {
  id: string;
  group: string;
  description: string;
  /** The shared route shape every contestant implements for this scenario. */
  spec: BattleRouteSpec;
  target: BattleTarget;
  expect: BattleExpectation;
  invalidProbe?: BattleInvalidProbe;
}

/**
 * A public in-process handler: a `Request` in, a `Response` (or a promise of
 * one) out, with no listening socket involved. Used by the overhead benchmark
 * to measure framework overhead alone.
 */
export type InProcessHandler = (
  request: Request,
) => Response | Promise<Response>;

/** Builds a framework's public in-process handler for a shared route spec. */
export type InProcessHandlerFactory = (
  spec: BattleRouteSpec,
) => Promise<InProcessHandler>;

/** What every file in `battle/challengers/` exports. */
export interface Challenger {
  createApp(spec: BattleRouteSpec): FrameworkApp;
  /** Missing when the framework has no in-process handler (Express). */
  createHandler?: InProcessHandlerFactory;
}
