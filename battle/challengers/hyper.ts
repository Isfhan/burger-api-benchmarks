import { Hyper, MINIMAL_SECURITY, text, type Middleware } from '../vendor/hyper/core/index.ts';
import { z } from 'zod';
import type {
  BattleRouteSpec,
  FrameworkApp,
  InProcessHandler,
} from '../types';

const validationSchema = z.object({ name: z.string(), age: z.number() });

const authMiddleware: Middleware = ({ req, next }) => {
  if (req.headers.get('authorization') !== 'Bearer bench') {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  return next();
};

/**
 * Builds a Hyper app for a battle route spec. Handlers return plain objects,
 * the style Hyper's own benchmarks use. `minimal` applies Hyper's
 * `MINIMAL_SECURITY` preset (no security headers, no method-override check, no
 * handler timeout), which is also what its published numbers are measured with.
 */
export function buildApp(spec: BattleRouteSpec, minimal: boolean): Hyper {
  const app = new Hyper(minimal ? { security: MINIMAL_SECURITY } : {});

  switch (spec.kind) {
    case 'static':
    case 'json':
      app.get(spec.path, () => spec.response as object);
      break;
    case 'param':
      app.get(spec.path, ({ params }: any) => ({
        id: params.id,
        ...(spec.response as object),
      }));
      break;
    case 'query':
      app.get(spec.path, ({ query }: any) => ({ q: query.q, page: query.page }));
      break;
    case 'validation':
      app.post(spec.path, { body: validationSchema }, ({ body }: any) => body as object);
      break;
    case 'auth-hook':
      app.get(spec.path, { use: [authMiddleware] }, () => spec.response as object);
      break;
    case 'not-found':
      app.get(spec.path, () => ({ ok: true }));
      break;
    case 'many-routes': {
      for (let i = 0; i < spec.count; i++) {
        app.get(`/bench/many/s${i}`, () => ({ ok: true }));
      }
      for (let i = 0; i < spec.count; i++) {
        app.get(`/bench/many/p${i}/:id`, ({ params }: any) => ({ id: params.id }));
      }
      break;
    }
    case 'text':
      // `text()` always carries the security headers, so the minimal app returns
      // a plain `Response`, like the other contestants.
      app.get(
        spec.path,
        minimal
          ? () => new Response(spec.text, { headers: { 'content-type': 'text/plain' } })
          : () => text(spec.text),
      );
      break;
  }

  return app;
}

/**
 * Wraps the app in the framework-agnostic server contract used by the HTTP
 * battle runner. Mounts Hyper's compiled native routes on `Bun.serve`, as its
 * own benchmarks do. `listen()` is avoided because in production it binds
 * `0.0.0.0`, which alone costs about 20% on Windows (raw `Bun.serve` too), while
 * every other contestant uses Bun's default address.
 */
export function createApp(spec: BattleRouteSpec, minimal = false): FrameworkApp {
  const built = buildApp(spec, minimal).build();

  let server: { stop: () => void } | undefined;
  return {
    start(port: number) {
      server = Bun.serve({
        port,
        routes: built.routes as Record<string, Response>,
        fetch: built.fetch,
      });
    },
    stop() {
      server?.stop();
    },
  };
}

/** The public in-process handler: `app.build().fetch(request)`. */
export async function createHandler(
  spec: BattleRouteSpec,
  minimal = false,
): Promise<InProcessHandler> {
  const built = buildApp(spec, minimal).build();
  return (request) => built.fetch(request);
}
