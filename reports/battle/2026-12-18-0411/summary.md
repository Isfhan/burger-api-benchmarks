# BurgerAPI Battle — Framework Comparison

_Generated 2026-12-17 · profile `default` · 1 run · seed 2127006008 · Bun 1.4.5_

**Environment:** win32/x64 · Intel(R) Core(TM) i5-14400F (16 cores) · 31.8 GB
**Frameworks:** BurgerAPI 1.0.0-beta.7 (4a5e4fb, clean) · Elysia 1.4.32 · Elysia 2 2.0.0-rc.9 · Hono 4.13.27 · Hono 5 5.0.3 · Express 5.3.0
**Validators:** BurgerAPI — Zod `schema: { post: { body: z.object(...) } }`; Elysia — TypeBox `t.Object({ name: t.String(), age: t.Number() })`; Elysia 2 — TypeBox `t.Object({ name: t.String(), age: t.Number() })`; Hono — `@hono/zod-validator` with Zod; Hono 5 — `hono/validator` with Zod `safeParse`; Express — Zod `safeParse` in the handler
**Correctness gate:** each contestant was probed once before warm-up; status, content-type and body had to match the expected response. A `FAIL` cell was not measured.
**Runtime note:** all frameworks were run on Bun. Express is Node-based and ran
under Bun's Node compatibility layer (not native Node); its numbers reflect that.
**Noise control:** contestant order was shuffled per scenario with a seeded
Fisher-Yates shuffle (seed 2127006008); each cell is the mean of 1 run
with the req/s min–max spread shown in parentheses.

## Throughput (requests/sec, higher is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Express | Winner
--- | --- | --- | --- | --- | --- | --- | ---
routing/static | 111,058 req/s | 108,769 req/s | 97,915 req/s | 107,256 req/s | 99,724 req/s | 58,508 req/s | BurgerAPI
routing/param | 105,270 req/s | 111,138 req/s | 110,074 req/s | 109,185 req/s | 112,294 req/s | 61,110 req/s | Hono 5
routing/many-routes | 95,295 req/s | 98,527 req/s | 109,032 req/s | 107,827 req/s | 102,468 req/s | 39,274 req/s | Elysia 2
json/echo | 107,171 req/s | 108,239 req/s | 112,201 req/s | 108,823 req/s | 111,515 req/s | 64,015 req/s | Elysia 2
validation/body | 100,555 req/s | 97,096 req/s | 99,557 req/s | 77,847 req/s | 76,427 req/s | 43,964 req/s | BurgerAPI
request/query | 116,184 req/s | 116,601 req/s | 119,508 req/s | 110,360 req/s | 110,053 req/s | 60,863 req/s | Elysia 2
hooks/auth | 115,486 req/s | 114,435 req/s | 111,594 req/s | 104,783 req/s | 101,695 req/s | 66,102 req/s | BurgerAPI
errors/not-found | 115,105 req/s | 108,376 req/s | 111,645 req/s | 114,102 req/s | 113,558 req/s | 67,636 req/s | BurgerAPI
response/text | 110,902 req/s | 110,909 req/s | 110,135 req/s | 113,912 req/s | 109,180 req/s | 66,793 req/s | Hono

## Latency p99 (ms, lower is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Express
--- | --- | --- | --- | --- | --- | ---
routing/static | 3.18 ms | 3.70 ms | 4.24 ms | 3.74 ms | 3.83 ms | 7.41 ms
routing/param | 3.48 ms | 3.23 ms | 3.13 ms | 5.00 ms | 3.18 ms | 6.29 ms
routing/many-routes | 5.30 ms | 4.00 ms | 3.71 ms | 3.65 ms | 4.25 ms | 9.04 ms
json/echo | 3.51 ms | 4.00 ms | 3.27 ms | 4.00 ms | 3.29 ms | 6.00 ms
validation/body | 3.65 ms | 4.19 ms | 4.00 ms | 5.58 ms | 6.00 ms | 8.42 ms
request/query | 3.01 ms | 3.11 ms | 3.00 ms | 3.25 ms | 3.46 ms | 6.20 ms
hooks/auth | 3.09 ms | 3.05 ms | 4.00 ms | 3.44 ms | 4.31 ms | 5.71 ms
errors/not-found | 3.13 ms | 4.32 ms | 3.28 ms | 3.16 ms | 3.15 ms | 5.49 ms
response/text | 3.15 ms | 3.14 ms | 3.36 ms | 3.41 ms | 3.23 ms | 5.78 ms

## Startup (ms, spawn to ready, lower is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Express
--- | --- | --- | --- | --- | --- | ---
routing/static | 192 ms | 168 ms | 169 ms | 173 ms | 174 ms | 170 ms
routing/param | 171 ms | 174 ms | 170 ms | 151 ms | 152 ms | 174 ms
routing/many-routes | 172 ms | 171 ms | 174 ms | 172 ms | 173 ms | 172 ms
json/echo | 174 ms | 170 ms | 174 ms | 173 ms | 172 ms | 175 ms
validation/body | 173 ms | 173 ms | 171 ms | 149 ms | 171 ms | 174 ms
request/query | 166 ms | 153 ms | 154 ms | 174 ms | 170 ms | 173 ms
hooks/auth | 172 ms | 171 ms | 145 ms | 172 ms | 169 ms | 172 ms
errors/not-found | 173 ms | 170 ms | 172 ms | 152 ms | 166 ms | 170 ms
response/text | 171 ms | 168 ms | 151 ms | 149 ms | 171 ms | 152 ms

## Memory after load (MB, RSS, lower is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Express
--- | --- | --- | --- | --- | --- | ---
routing/static | 83.5 MB | 82.0 MB | 88.4 MB | 80.8 MB | 83.4 MB | 130.2 MB
routing/param | 82.4 MB | 83.6 MB | 86.8 MB | 82.7 MB | 84.0 MB | 132.3 MB
routing/many-routes | 91.5 MB | 79.2 MB | 89.1 MB | 84.2 MB | 85.3 MB | 122.8 MB
json/echo | 82.0 MB | 81.7 MB | 85.0 MB | 83.7 MB | 82.5 MB | 134.7 MB
validation/body | 87.3 MB | 90.2 MB | 93.3 MB | 85.9 MB | 86.8 MB | 138.9 MB
request/query | 82.2 MB | 82.4 MB | 88.8 MB | 84.7 MB | 83.8 MB | 137.5 MB
hooks/auth | 85.0 MB | 84.8 MB | 90.9 MB | 83.6 MB | 84.3 MB | 138.5 MB
errors/not-found | 83.2 MB | 82.1 MB | 83.4 MB | 83.0 MB | 83.7 MB | 140.0 MB
response/text | 81.9 MB | 82.7 MB | 86.2 MB | 85.0 MB | 84.5 MB | 136.9 MB

## Overall average (mean across all 9 scenarios)

BurgerAPI: 108,558 req/s (4 wins of 9)  
Elysia: 108,232 req/s (0 wins of 9)  
Elysia 2: 109,073 req/s (3 wins of 9)  
Hono: 106,011 req/s (1 win of 9)  
Hono 5: 104,102 req/s (1 win of 9)  
Express: 58,696 req/s (0 wins of 9)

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
