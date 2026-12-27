import { z } from 'zod';
import type { BattleRouteSpec, FrameworkApp, InProcessHandler } from '../types';

const validationSchema = z.object({ name: z.string(), age: z.number() });

type Handler = (req: Bun.BunRequest) => Response | Promise<Response>;

/**
 * Plain `Bun.serve` with no framework: the limit the others are measured
 * against. Each handler does only the work the scenario needs.
 */
function buildRoutes(spec: BattleRouteSpec): Record<string, Record<string, Handler>> {
  switch (spec.kind) {
    case 'static':
    case 'json':
      return { [spec.path]: { GET: () => Response.json(spec.response) } };
    case 'param':
      return {
        [spec.path]: {
          GET: (req) =>
            Response.json({
              id: (req.params as Record<string, string>).id,
              ...(spec.response as object),
            }),
        },
      };
    case 'query':
      return {
        [spec.path]: {
          GET: (req) => {
            const query = new URLSearchParams(req.url.slice(req.url.indexOf('?') + 1));
            return Response.json({ q: query.get('q'), page: query.get('page') });
          },
        },
      };
    case 'validation':
      return {
        [spec.path]: {
          POST: async (req) => {
            const result = validationSchema.safeParse(await req.json());
            return result.success
              ? Response.json(result.data)
              : Response.json({ error: 'invalid body' }, { status: 422 });
          },
        },
      };
    case 'auth-hook':
      return {
        [spec.path]: {
          GET: (req) =>
            req.headers.get('authorization') === 'Bearer bench'
              ? Response.json(spec.response)
              : Response.json({ error: 'unauthorized' }, { status: 401 }),
        },
      };
    case 'not-found':
      return { [spec.path]: { GET: () => Response.json({ ok: true }) } };
    case 'many-routes': {
      const routes: Record<string, Record<string, Handler>> = {};
      for (let i = 0; i < spec.count; i++) {
        routes[`/bench/many/s${i}`] = { GET: () => Response.json({ ok: true }) };
        routes[`/bench/many/p${i}/:id`] = {
          GET: (req) => Response.json({ id: (req.params as Record<string, string>).id }),
        };
      }
      return routes;
    }
    case 'text':
      return {
        [spec.path]: {
          GET: () => new Response(spec.text, { headers: { 'content-type': 'text/plain' } }),
        },
      };
  }
}

export function createApp(spec: BattleRouteSpec): FrameworkApp {
  let server: { stop: () => void } | undefined;
  return {
    start(port: number) {
      server = Bun.serve({
        port,
        routes: buildRoutes(spec) as Record<string, Record<string, () => Response>>,
        fetch: () => Response.json({ error: 'not found' }, { status: 404 }),
      });
    },
    stop() {
      server?.stop();
    },
  };
}

/** Plain Bun has no framework code to time, so the overhead tool skips it. */
export function createHandler(): Promise<InProcessHandler> {
  throw new Error('Plain Bun has no in-process handler.');
}
