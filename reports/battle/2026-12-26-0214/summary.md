# BurgerAPI Battle — Framework Comparison

_Generated 2026-12-26 · profile `default` · 3 runs · seed 4026866093 · Bun 1.5.0_

**Environment:** win32/x64 · Intel(R) Core(TM) i5-14400F (16 cores) · 31.8 GB
**Frameworks:** BurgerAPI 1.0.0-beta.13 (f2cb495, clean) · Elysia 2 2.0.0-rc.13 · Hono 5 5.0.5 · Hyper 1.5.1 (copied 2026-12-25)
**Validators:** BurgerAPI — Zod `schema: { post: { body: z.object(...) } }`; Elysia 2 — TypeBox `t.Object({ name: t.String(), age: t.Number() })`; Hono 5 — `hono/validator` with Zod `safeParse`; Hyper — Zod `{ body: z.object(...) }`; Hyper (fewer safety checks) — Zod `{ body: z.object(...) }`
**Correctness gate:** each contestant was probed once before warm-up; status, content-type and body had to match the expected response. A `FAIL` cell was not measured.
**Runtime note:** all frameworks were run on Bun.
**Noise control:** contestant order was shuffled per scenario with a seeded
Fisher-Yates shuffle (seed 4026866093); each cell is the mean of 3 runs
with the req/s min–max spread shown in parentheses.
**CPU pinning:** server 0-3 · client 4-15 (logical CPUs).

## Throughput (requests/sec, higher is better)

Scenario | BurgerAPI | Elysia 2 | Hono 5 | Hyper | Hyper (fewer safety checks) | Winner
--- | --- | --- | --- | --- | --- | ---
routing/static | 126,845 req/s (124,410–128,478) | 127,090 req/s (126,340–128,097) | 116,288 req/s (115,362–117,323) | 114,051 req/s (112,973–115,458) | 128,551 req/s (127,532–130,445) | Hyper (fewer safety checks)
routing/param | 124,026 req/s (123,294–125,445) | 125,407 req/s (124,691–126,065) | 112,276 req/s (111,769–113,258) | 112,225 req/s (111,588–112,579) | 125,457 req/s (124,500–126,452) | Hyper (fewer safety checks)
routing/many-routes | 116,891 req/s (115,745–117,868) | 118,696 req/s (116,746–120,343) | 106,833 req/s (105,868–107,872) | 105,379 req/s (105,095–105,559) | 118,193 req/s (115,212–122,881) | Elysia 2
json/echo | 125,424 req/s (123,626–126,399) | 126,526 req/s (126,104–126,771) | 115,040 req/s (114,840–115,330) | 112,340 req/s (110,724–113,671) | 126,835 req/s (126,755–126,963) | Hyper (fewer safety checks)
validation/body | 105,567 req/s (104,374–106,520) | 105,216 req/s (103,659–106,773) | 97,699 req/s (97,362–98,142) | 104,145 req/s (103,729–104,855) | 105,795 req/s (105,186–106,262) | Hyper (fewer safety checks)
request/query | 120,172 req/s (118,514–123,320) | 121,022 req/s (119,071–123,400) | 110,025 req/s (109,635–110,756) | 108,835 req/s (108,340–109,593) | 121,767 req/s (119,276–123,573) | Hyper (fewer safety checks)
hooks/auth | 119,746 req/s (118,937–121,117) | 118,554 req/s (118,033–119,491) | 105,845 req/s (102,864–107,414) | 110,417 req/s (108,601–111,768) | 120,068 req/s (119,289–120,653) | Hyper (fewer safety checks)
errors/not-found | 122,016 req/s (121,350–122,976) | 124,424 req/s (123,635–124,836) | 110,385 req/s (108,079–112,424) | 110,208 req/s (109,857–110,440) | 116,938 req/s (116,598–117,260) | Elysia 2
response/text | 123,722 req/s (122,425–124,811) | 124,030 req/s (123,065–124,538) | 116,052 req/s (115,296–116,951) | 116,309 req/s (114,726–119,348) | 123,331 req/s (121,203–126,891) | Elysia 2

## Latency p99 (ms, lower is better)

Scenario | BurgerAPI | Elysia 2 | Hono 5 | Hyper | Hyper (fewer safety checks)
--- | --- | --- | --- | --- | ---
routing/static | 3.05 ms | 3.11 ms | 3.06 ms | 3.13 ms | 3.07 ms
routing/param | 3.06 ms | 3.15 ms | 3.09 ms | 3.05 ms | 3.00 ms
routing/many-routes | 3.05 ms | 3.05 ms | 3.51 ms | 3.62 ms | 2.96 ms
json/echo | 3.04 ms | 3.08 ms | 3.10 ms | 3.10 ms | 3.07 ms
validation/body | 3.73 ms | 3.44 ms | 3.78 ms | 3.72 ms | 3.57 ms
request/query | 3.20 ms | 3.07 ms | 3.24 ms | 3.17 ms | 3.05 ms
hooks/auth | 3.09 ms | 3.14 ms | 3.57 ms | 3.27 ms | 3.06 ms
errors/not-found | 3.05 ms | 3.09 ms | 3.43 ms | 3.10 ms | 3.13 ms
response/text | 3.12 ms | 3.06 ms | 3.10 ms | 3.24 ms | 2.99 ms

## Startup (ms, spawn to ready, lower is better)

Scenario | BurgerAPI | Elysia 2 | Hono 5 | Hyper | Hyper (fewer safety checks)
--- | --- | --- | --- | --- | ---
routing/static | 47 ms | 35 ms | 33 ms | 34 ms | 40 ms
routing/param | 38 ms | 34 ms | 31 ms | 34 ms | 34 ms
routing/many-routes | 48 ms | 35 ms | 32 ms | 36 ms | 37 ms
json/echo | 40 ms | 35 ms | 32 ms | 34 ms | 35 ms
validation/body | 40 ms | 32 ms | 31 ms | 33 ms | 35 ms
request/query | 39 ms | 32 ms | 31 ms | 34 ms | 40 ms
hooks/auth | 39 ms | 39 ms | 31 ms | 34 ms | 36 ms
errors/not-found | 39 ms | 39 ms | 31 ms | 34 ms | 34 ms
response/text | 39 ms | 35 ms | 32 ms | 34 ms | 34 ms

## Memory after load (MB, RSS, lower is better)

Scenario | BurgerAPI | Elysia 2 | Hono 5 | Hyper | Hyper (fewer safety checks)
--- | --- | --- | --- | --- | ---
routing/static | 46.8 MB | 50.0 MB | 47.9 MB | 49.6 MB | 43.2 MB
routing/param | 47.3 MB | 50.1 MB | 47.9 MB | 50.3 MB | 45.3 MB
routing/many-routes | 55.6 MB | 56.5 MB | 48.3 MB | 49.0 MB | 47.6 MB
json/echo | 47.5 MB | 49.4 MB | 48.7 MB | 49.7 MB | 43.7 MB
validation/body | 53.0 MB | 61.8 MB | 50.4 MB | 52.4 MB | 51.2 MB
request/query | 48.8 MB | 53.1 MB | 48.9 MB | 50.6 MB | 48.5 MB
hooks/auth | 52.6 MB | 53.8 MB | 49.1 MB | 49.3 MB | 47.7 MB
errors/not-found | 49.8 MB | 51.2 MB | 48.1 MB | 50.7 MB | 48.6 MB
response/text | 47.6 MB | 53.6 MB | 49.9 MB | 50.1 MB | 47.5 MB

## Overall average (mean across all 9 scenarios)

BurgerAPI: 120,490 req/s (0 wins of 9)  
Elysia 2: 121,219 req/s (3 wins of 9)  
Hono 5: 110,049 req/s (0 wins of 9)  
Hyper: 110,434 req/s (0 wins of 9)  
Hyper (fewer safety checks): 120,770 req/s (6 wins of 9)

## Non-2xx responses

None. Bombardier reported no non-2xx responses outside the expected 404 scenario.

## Failed correctness checks

None. Every contestant passed the correctness gate.

## How to read this

Each scenario implements an identical route shape in every framework, so the
difference is framework overhead, not application logic. The same Bombardier load
settings (connections, duration, warm-up) were applied to every contestant.

> Elysia 2 is a release candidate.
> Hyper sends six security headers, checks for method overrides and arms a
> handler timeout by default. "Hyper (fewer safety checks)" is Hyper with its
> `MINIMAL_SECURITY` preset, which turns those off.
