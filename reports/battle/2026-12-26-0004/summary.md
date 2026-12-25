# BurgerAPI Battle — Framework Comparison

_Generated 2026-12-25 · profile `default` · 3 runs · seed 459421457 · Bun 1.5.0_

**Environment:** win32/x64 · Intel(R) Core(TM) i5-14400F (16 cores) · 31.8 GB
**Frameworks:** BurgerAPI 1.0.0-beta.11 (47011b5, clean) · Elysia 2 2.0.0-rc.13 · Hono 5 5.0.5 · Hyper 1.5.1 (copied 2026-12-25)
**Validators:** BurgerAPI — Zod `schema: { post: { body: z.object(...) } }`; Elysia 2 — TypeBox `t.Object({ name: t.String(), age: t.Number() })`; Hono 5 — `hono/validator` with Zod `safeParse`; Hyper — Zod `{ body: z.object(...) }`; Hyper (minimal) — Zod `{ body: z.object(...) }`
**Correctness gate:** each contestant was probed once before warm-up; status, content-type and body had to match the expected response. A `FAIL` cell was not measured.
**Runtime note:** all frameworks were run on Bun.
**Noise control:** contestant order was shuffled per scenario with a seeded
Fisher-Yates shuffle (seed 459421457); each cell is the mean of 3 runs
with the req/s min–max spread shown in parentheses.
**CPU pinning:** server 0-3 · client 4-15 (logical CPUs).

## Throughput (requests/sec, higher is better)

Scenario | BurgerAPI | Elysia 2 | Hono 5 | Hyper | Hyper (minimal) | Winner
--- | --- | --- | --- | --- | --- | ---
routing/static | 124,723 req/s (124,451–125,132) | 126,319 req/s (125,803–126,742) | 114,927 req/s (113,717–115,806) | 113,375 req/s (112,727–114,664) | 126,884 req/s (126,302–127,743) | Hyper (minimal)
routing/param | 122,220 req/s (121,414–123,076) | 123,362 req/s (123,285–123,487) | 111,762 req/s (111,080–112,209) | 110,991 req/s (110,602–111,442) | 125,223 req/s (124,988–125,510) | Hyper (minimal)
routing/many-routes | 116,023 req/s (114,854–117,098) | 118,124 req/s (117,827–118,606) | 107,621 req/s (107,559–107,700) | 105,076 req/s (104,833–105,538) | 114,621 req/s (113,357–115,986) | Elysia 2
json/echo | 124,706 req/s (123,863–125,759) | 126,128 req/s (122,967–129,433) | 113,714 req/s (112,900–114,497) | 111,336 req/s (109,153–112,610) | 126,750 req/s (125,107–129,065) | Hyper (minimal)
validation/body | 102,276 req/s (100,890–103,795) | 106,624 req/s (104,696–109,029) | 96,604 req/s (95,953–97,794) | 100,855 req/s (98,879–102,364) | 103,625 req/s (101,471–106,412) | Elysia 2
request/query | 118,759 req/s (117,489–119,804) | 119,060 req/s (117,484–120,457) | 108,494 req/s (107,533–109,439) | 108,590 req/s (106,492–110,250) | 117,776 req/s (117,016–118,744) | Elysia 2
hooks/auth | 118,270 req/s (116,153–120,718) | 115,561 req/s (114,463–117,227) | 103,266 req/s (99,522–106,426) | 109,232 req/s (108,086–109,849) | 118,770 req/s (117,595–119,851) | Hyper (minimal)
errors/not-found | 121,528 req/s (120,966–122,151) | 123,001 req/s (121,745–123,808) | 111,317 req/s (111,153–111,587) | 111,070 req/s (110,621–111,401) | 115,850 req/s (115,016–116,402) | Elysia 2
response/text | 122,159 req/s (121,652–122,626) | 123,689 req/s (123,192–124,616) | 116,172 req/s (115,001–117,314) | 115,980 req/s (114,843–118,082) | 125,017 req/s (121,520–130,237) | Hyper (minimal)

## Latency p99 (ms, lower is better)

Scenario | BurgerAPI | Elysia 2 | Hono 5 | Hyper | Hyper (minimal)
--- | --- | --- | --- | --- | ---
routing/static | 3.05 ms | 3.13 ms | 3.00 ms | 3.07 ms | 2.97 ms
routing/param | 3.05 ms | 3.00 ms | 3.08 ms | 3.04 ms | 3.00 ms
routing/many-routes | 3.11 ms | 3.15 ms | 3.27 ms | 3.60 ms | 3.05 ms
json/echo | 3.04 ms | 3.17 ms | 3.08 ms | 3.12 ms | 2.98 ms
validation/body | 3.63 ms | 3.67 ms | 3.93 ms | 3.81 ms | 3.68 ms
request/query | 3.13 ms | 3.12 ms | 3.25 ms | 3.20 ms | 3.05 ms
hooks/auth | 3.17 ms | 3.36 ms | 3.77 ms | 3.30 ms | 3.03 ms
errors/not-found | 3.05 ms | 3.10 ms | 3.18 ms | 3.14 ms | 3.23 ms
response/text | 3.09 ms | 3.11 ms | 3.12 ms | 3.04 ms | 3.12 ms

## Startup (ms, spawn to ready, lower is better)

Scenario | BurgerAPI | Elysia 2 | Hono 5 | Hyper | Hyper (minimal)
--- | --- | --- | --- | --- | ---
routing/static | 40 ms | 39 ms | 32 ms | 34 ms | 34 ms
routing/param | 39 ms | 35 ms | 31 ms | 34 ms | 35 ms
routing/many-routes | 48 ms | 35 ms | 32 ms | 37 ms | 36 ms
json/echo | 39 ms | 35 ms | 32 ms | 35 ms | 36 ms
validation/body | 39 ms | 35 ms | 29 ms | 33 ms | 39 ms
request/query | 37 ms | 34 ms | 31 ms | 34 ms | 33 ms
hooks/auth | 39 ms | 35 ms | 31 ms | 33 ms | 34 ms
errors/not-found | 39 ms | 34 ms | 31 ms | 34 ms | 34 ms
response/text | 39 ms | 34 ms | 31 ms | 34 ms | 35 ms

## Memory after load (MB, RSS, lower is better)

Scenario | BurgerAPI | Elysia 2 | Hono 5 | Hyper | Hyper (minimal)
--- | --- | --- | --- | --- | ---
routing/static | 46.7 MB | 47.9 MB | 47.8 MB | 49.9 MB | 44.4 MB
routing/param | 47.3 MB | 51.4 MB | 49.5 MB | 50.3 MB | 44.8 MB
routing/many-routes | 57.0 MB | 56.4 MB | 47.3 MB | 48.8 MB | 46.9 MB
json/echo | 46.4 MB | 46.8 MB | 48.2 MB | 50.2 MB | 43.1 MB
validation/body | 53.0 MB | 60.7 MB | 50.1 MB | 51.3 MB | 50.1 MB
request/query | 50.1 MB | 53.1 MB | 49.3 MB | 50.8 MB | 48.8 MB
hooks/auth | 49.5 MB | 56.0 MB | 47.7 MB | 50.4 MB | 47.1 MB
errors/not-found | 47.4 MB | 51.8 MB | 47.6 MB | 50.4 MB | 48.6 MB
response/text | 47.4 MB | 52.9 MB | 49.8 MB | 51.2 MB | 48.2 MB

## Overall average (mean across all 9 scenarios)

BurgerAPI: 118,963 req/s (0 wins of 9)  
Elysia 2: 120,208 req/s (4 wins of 9)  
Hono 5: 109,319 req/s (0 wins of 9)  
Hyper: 109,612 req/s (0 wins of 9)  
Hyper (minimal): 119,391 req/s (5 wins of 9)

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
> handler timeout by default. "Hyper (minimal)" is the same version with its
> `MINIMAL_SECURITY` preset, which turns those off.
