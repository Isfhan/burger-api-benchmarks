# BurgerAPI Battle — Framework Comparison

_Generated 2026-12-25 · profile `default` · 3 runs · seed 2140915694 · Bun 1.5.0_

**Environment:** win32/x64 · Intel(R) Core(TM) i5-14400F (16 cores) · 31.8 GB
**Frameworks:** BurgerAPI 1.0.0-beta.9 (7264328, clean) · Elysia 1.4.32 · Elysia 2 2.0.0-rc.9 · Hono 4.13.27 · Hono 5 5.0.3 · Hyper 1.0.0 (copied 2026-12-21) · Express 5.3.0
**Validators:** BurgerAPI — Zod `schema: { post: { body: z.object(...) } }`; Elysia — TypeBox `t.Object({ name: t.String(), age: t.Number() })`; Elysia 2 — TypeBox `t.Object({ name: t.String(), age: t.Number() })`; Hono — `@hono/zod-validator` with Zod; Hono 5 — `hono/validator` with Zod `safeParse`; Hyper — Zod `{ body: z.object(...) }`; Hyper (minimal) — Zod `{ body: z.object(...) }`; Express — Zod `safeParse` in the handler
**Correctness gate:** each contestant was probed once before warm-up; status, content-type and body had to match the expected response. A `FAIL` cell was not measured.
**Runtime note:** all frameworks were run on Bun. Express is Node-based and ran
under Bun's Node compatibility layer (not native Node); its numbers reflect that.
**Noise control:** contestant order was shuffled per scenario with a seeded
Fisher-Yates shuffle (seed 2140915694); each cell is the mean of 3 runs
with the req/s min–max spread shown in parentheses.
**CPU pinning:** server 0-3 · client 4-15 (logical CPUs).

## Throughput (requests/sec, higher is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Hyper | Hyper (minimal) | Express | Winner
--- | --- | --- | --- | --- | --- | --- | --- | --- | ---
routing/static | 121,217 req/s (120,729–121,882) | 125,906 req/s (124,060–127,225) | 119,975 req/s (113,748–123,541) | 114,678 req/s (113,234–116,121) | 116,020 req/s (113,473–118,188) | 114,018 req/s (112,067–115,654) | 129,107 req/s (127,270–130,288) | 87,000 req/s (85,852–87,686) | Hyper (minimal)
routing/param | 122,578 req/s (120,727–124,687) | 122,642 req/s (119,028–124,926) | 117,233 req/s (113,174–119,843) | 109,962 req/s (107,929–111,184) | 110,501 req/s (107,548–112,522) | 112,454 req/s (111,101–114,271) | 125,762 req/s (125,357–126,149) | 78,312 req/s (66,684–85,572) | Hyper (minimal)
routing/many-routes | 110,002 req/s (104,395–115,826) | 102,004 req/s (92,029–109,419) | 116,045 req/s (111,661–119,788) | 97,372 req/s (85,679–105,754) | 102,973 req/s (99,700–107,173) | 100,756 req/s (93,711–105,229) | 112,806 req/s (109,477–116,260) | 46,923 req/s (43,556–51,568) | Elysia 2
json/echo | 120,679 req/s (120,188–121,415) | 124,495 req/s (121,999–127,621) | 122,461 req/s (117,944–127,037) | 115,832 req/s (114,405–116,676) | 114,039 req/s (108,845–117,159) | 109,671 req/s (104,636–115,057) | 127,456 req/s (122,611–131,594) | 78,663 req/s (74,861–84,742) | Hyper (minimal)
validation/body | 104,618 req/s (101,278–108,365) | 106,521 req/s (103,705–108,397) | 103,354 req/s (92,726–109,447) | 93,872 req/s (88,167–97,206) | 98,354 req/s (95,484–100,525) | 100,475 req/s (89,883–106,663) | 104,737 req/s (97,351–109,765) | 58,911 req/s (54,235–61,320) | Elysia
request/query | 118,249 req/s (118,020–118,501) | 116,253 req/s (114,911–117,245) | 118,900 req/s (117,053–120,097) | 109,114 req/s (107,799–109,924) | 110,068 req/s (107,461–111,930) | 107,060 req/s (102,672–109,469) | 118,286 req/s (114,854–121,280) | 76,960 req/s (68,939–81,355) | Elysia 2
hooks/auth | 108,699 req/s (106,815–111,242) | 112,755 req/s (110,290–116,985) | 111,526 req/s (109,461–115,067) | 103,507 req/s (100,189–110,034) | 106,660 req/s (103,801–108,844) | 108,558 req/s (103,334–113,051) | 120,040 req/s (118,093–121,045) | 84,203 req/s (81,643–86,113) | Hyper (minimal)
errors/not-found | 123,342 req/s (121,721–125,276) | 128,887 req/s (125,851–131,710) | 125,620 req/s (124,549–127,071) | 109,824 req/s (107,682–111,478) | 112,020 req/s (111,410–112,750) | 101,310 req/s (100,788–102,063) | 113,437 req/s (109,515–115,737) | 84,394 req/s (82,225–86,819) | Elysia
response/text | 119,291 req/s (115,539–121,171) | 123,621 req/s (120,432–125,755) | 119,220 req/s (117,568–121,578) | 115,680 req/s (113,640–116,954) | 116,327 req/s (111,962–118,648) | 116,856 req/s (114,103–118,827) | 123,527 req/s (120,156–125,795) | 87,574 req/s (84,713–89,278) | Elysia

## Latency p99 (ms, lower is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Hyper | Hyper (minimal) | Express
--- | --- | --- | --- | --- | --- | --- | --- | ---
routing/static | 2.98 ms | 3.13 ms | 3.31 ms | 3.07 ms | 3.07 ms | 3.06 ms | 2.95 ms | 4.32 ms
routing/param | 3.31 ms | 3.04 ms | 3.34 ms | 3.37 ms | 3.55 ms | 3.14 ms | 2.97 ms | 5.42 ms
routing/many-routes | 3.65 ms | 4.38 ms | 3.49 ms | 4.18 ms | 3.84 ms | 4.13 ms | 3.42 ms | 7.68 ms
json/echo | 3.22 ms | 3.14 ms | 3.30 ms | 3.09 ms | 4.19 ms | 3.67 ms | 3.06 ms | 5.13 ms
validation/body | 3.60 ms | 3.55 ms | 3.86 ms | 4.12 ms | 3.90 ms | 3.88 ms | 3.62 ms | 6.35 ms
request/query | 3.00 ms | 3.16 ms | 3.03 ms | 3.18 ms | 3.25 ms | 3.57 ms | 3.09 ms | 5.05 ms
hooks/auth | 3.27 ms | 3.26 ms | 3.30 ms | 3.65 ms | 3.52 ms | 3.54 ms | 3.06 ms | 4.55 ms
errors/not-found | 3.00 ms | 2.88 ms | 3.06 ms | 3.26 ms | 3.18 ms | 3.70 ms | 3.41 ms | 4.52 ms
response/text | 3.07 ms | 3.00 ms | 3.03 ms | 3.15 ms | 3.07 ms | 3.01 ms | 3.15 ms | 4.34 ms

## Startup (ms, spawn to ready, lower is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Hyper | Hyper (minimal) | Express
--- | --- | --- | --- | --- | --- | --- | --- | ---
routing/static | 80 ms | 59 ms | 302 ms | 113 ms | 44 ms | 128 ms | 59 ms | 122 ms
routing/param | 66 ms | 59 ms | 52 ms | 53 ms | 45 ms | 59 ms | 59 ms | 129 ms
routing/many-routes | 66 ms | 65 ms | 53 ms | 52 ms | 45 ms | 52 ms | 52 ms | 122 ms
json/echo | 67 ms | 53 ms | 54 ms | 47 ms | 54 ms | 54 ms | 61 ms | 108 ms
validation/body | 73 ms | 66 ms | 45 ms | 45 ms | 45 ms | 59 ms | 45 ms | 130 ms
request/query | 72 ms | 66 ms | 45 ms | 45 ms | 51 ms | 52 ms | 66 ms | 87 ms
hooks/auth | 66 ms | 66 ms | 66 ms | 52 ms | 45 ms | 45 ms | 58 ms | 92 ms
errors/not-found | 66 ms | 60 ms | 59 ms | 45 ms | 52 ms | 45 ms | 52 ms | 100 ms
response/text | 65 ms | 59 ms | 66 ms | 45 ms | 45 ms | 58 ms | 60 ms | 101 ms

## Memory after load (MB, RSS, lower is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Hyper | Hyper (minimal) | Express
--- | --- | --- | --- | --- | --- | --- | --- | ---
routing/static | 54.6 MB | 46.6 MB | 50.2 MB | 47.6 MB | 47.7 MB | 48.3 MB | 43.3 MB | 132.0 MB
routing/param | 51.5 MB | 49.6 MB | 55.0 MB | 48.6 MB | 48.2 MB | 47.8 MB | 45.5 MB | 132.4 MB
routing/many-routes | 55.8 MB | 49.0 MB | 52.7 MB | 48.6 MB | 48.2 MB | 49.7 MB | 47.5 MB | 122.6 MB
json/echo | 53.3 MB | 48.3 MB | 50.7 MB | 47.9 MB | 47.0 MB | 47.5 MB | 43.4 MB | 127.8 MB
validation/body | 58.5 MB | 54.9 MB | 61.9 MB | 50.0 MB | 50.0 MB | 52.8 MB | 51.6 MB | 135.0 MB
request/query | 56.0 MB | 49.2 MB | 55.5 MB | 49.7 MB | 49.6 MB | 50.0 MB | 47.5 MB | 131.5 MB
hooks/auth | 56.4 MB | 53.6 MB | 56.6 MB | 47.6 MB | 46.2 MB | 50.1 MB | 47.6 MB | 134.8 MB
errors/not-found | 52.2 MB | 47.6 MB | 52.1 MB | 46.7 MB | 48.6 MB | 49.6 MB | 48.5 MB | 119.2 MB
response/text | 54.7 MB | 48.7 MB | 53.9 MB | 48.2 MB | 50.6 MB | 49.7 MB | 44.9 MB | 133.1 MB

## Overall average (mean across all 9 scenarios)

BurgerAPI: 116,519 req/s (0 wins of 9)  
Elysia: 118,120 req/s (3 wins of 9)  
Elysia 2: 117,148 req/s (2 wins of 9)  
Hono: 107,760 req/s (0 wins of 9)  
Hono 5: 109,662 req/s (0 wins of 9)  
Hyper: 107,906 req/s (0 wins of 9)  
Hyper (minimal): 119,462 req/s (4 wins of 9)  
Express: 75,882 req/s (0 wins of 9)

## Non-2xx responses

None. Bombardier reported no non-2xx responses outside the expected 404 scenario.

## Failed correctness checks

None. Every contestant passed the correctness gate.

## How to read this

Each scenario implements an identical route shape in every framework, so the
difference is framework overhead, not application logic. The same Bombardier load
settings (connections, duration, warm-up) were applied to every contestant.

> Fairness caveat: Express ran on Bun's Node compatibility, not raw Node. Treat
> its column as "Express-on-Bun", never as native Node.
> Elysia 2 (`elysia2`) is a release candidate, reported alongside the stable
> Elysia 1 line. Hono 5 (`hono5`) and Hono 4 are both stable.
> Hyper sends six security headers, checks for method overrides and arms a
> handler timeout by default. "Hyper (minimal)" is the same version with its
> `MINIMAL_SECURITY` preset, which turns those off.
