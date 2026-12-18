# BurgerAPI Battle — Framework Comparison

_Generated 2026-12-19 · profile `default` · 3 runs · seed 227242285 · Bun 1.4.5_

**Environment:** win32/x64 · Intel(R) Core(TM) i5-14400F (16 cores) · 31.8 GB
**Frameworks:** BurgerAPI 1.0.0-beta.7 (3e30227, clean) · Elysia 1.4.32 · Elysia 2 2.0.0-rc.9 · Hono 4.13.27 · Hono 5 5.0.3 · Express 5.3.0
**Validators:** BurgerAPI — Zod `schema: { post: { body: z.object(...) } }`; Elysia — TypeBox `t.Object({ name: t.String(), age: t.Number() })`; Elysia 2 — TypeBox `t.Object({ name: t.String(), age: t.Number() })`; Hono — `@hono/zod-validator` with Zod; Hono 5 — `hono/validator` with Zod `safeParse`; Express — Zod `safeParse` in the handler
**Correctness gate:** each contestant was probed once before warm-up; status, content-type and body had to match the expected response. A `FAIL` cell was not measured.
**Runtime note:** all frameworks were run on Bun. Express is Node-based and ran
under Bun's Node compatibility layer (not native Node); its numbers reflect that.
**Noise control:** contestant order was shuffled per scenario with a seeded
Fisher-Yates shuffle (seed 227242285); each cell is the mean of 3 runs
with the req/s min–max spread shown in parentheses.
**CPU pinning:** server 0-3 · client 4-15 (logical CPUs).

## Throughput (requests/sec, higher is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Express | Winner
--- | --- | --- | --- | --- | --- | --- | ---
routing/static | 121,540 req/s (117,972–123,598) | 123,118 req/s (119,157–125,168) | 122,433 req/s (118,950–124,322) | — | 116,621 req/s (113,751–118,300) | — | Elysia
routing/param | 121,859 req/s (120,647–123,193) | 124,268 req/s (122,628–125,548) | 120,780 req/s (119,054–122,431) | — | 116,370 req/s (115,671–117,238) | — | Elysia
routing/many-routes | 118,030 req/s (117,568–118,350) | 113,354 req/s (110,805–115,059) | 120,466 req/s (119,713–121,146) | — | 112,167 req/s (111,554–112,928) | — | Elysia 2
json/echo | 122,265 req/s (121,497–122,962) | 124,157 req/s (122,659–124,918) | 120,938 req/s (119,412–123,038) | — | 118,854 req/s (117,558–120,617) | — | Elysia
validation/body | 101,911 req/s (101,529–102,418) | 101,164 req/s (100,266–102,464) | 103,487 req/s (103,089–104,226) | — | 86,600 req/s (85,909–87,846) | — | Elysia 2
request/query | 120,148 req/s (119,513–120,674) | 120,280 req/s (119,647–121,411) | 121,292 req/s (120,798–121,945) | — | 114,663 req/s (113,495–115,734) | — | Elysia 2
hooks/auth | 114,371 req/s (113,378–115,070) | 115,369 req/s (114,614–116,304) | 115,140 req/s (114,369–115,909) | — | 105,084 req/s (104,569–105,487) | — | Elysia
errors/not-found | 124,873 req/s (123,897–125,369) | 121,549 req/s (118,376–123,157) | 123,308 req/s (122,133–124,008) | — | 114,747 req/s (112,454–116,471) | — | BurgerAPI
response/text | 120,454 req/s (119,098–121,613) | 123,431 req/s (122,204–124,165) | 120,787 req/s (120,461–121,289) | — | 117,813 req/s (115,691–119,759) | — | Elysia

## Latency p99 (ms, lower is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Express
--- | --- | --- | --- | --- | --- | ---
routing/static | 3.00 ms | 3.02 ms | 3.01 ms | — | 3.03 ms | —
routing/param | 3.00 ms | 3.00 ms | 2.87 ms | — | 3.05 ms | —
routing/many-routes | 3.02 ms | 3.41 ms | 3.01 ms | — | 3.16 ms | —
json/echo | 3.00 ms | 3.67 ms | 3.03 ms | — | 2.97 ms | —
validation/body | 3.36 ms | 3.57 ms | 3.30 ms | — | 3.94 ms | —
request/query | 3.04 ms | 3.00 ms | 2.98 ms | — | 3.06 ms | —
hooks/auth | 3.06 ms | 3.07 ms | 3.08 ms | — | 3.34 ms | —
errors/not-found | 2.98 ms | 3.17 ms | 3.12 ms | — | 3.05 ms | —
response/text | 3.00 ms | 3.09 ms | 3.06 ms | — | 3.11 ms | —

## Startup (ms, spawn to ready, lower is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Express
--- | --- | --- | --- | --- | --- | ---
routing/static | 198 ms | 207 ms | 193 ms | — | 213 ms | —
routing/param | 191 ms | 201 ms | 209 ms | — | 200 ms | —
routing/many-routes | 194 ms | 185 ms | 187 ms | — | 179 ms | —
json/echo | 177 ms | 187 ms | 190 ms | — | 173 ms | —
validation/body | 170 ms | 204 ms | 187 ms | — | 184 ms | —
request/query | 171 ms | 200 ms | 214 ms | — | 193 ms | —
hooks/auth | 206 ms | 183 ms | 199 ms | — | 185 ms | —
errors/not-found | 204 ms | 214 ms | 227 ms | — | 184 ms | —
response/text | 214 ms | 215 ms | 187 ms | — | 200 ms | —

## Memory after load (MB, RSS, lower is better)

Scenario | BurgerAPI | Elysia | Elysia 2 | Hono | Hono 5 | Express
--- | --- | --- | --- | --- | --- | ---
routing/static | 83.5 MB | 80.4 MB | 84.5 MB | — | 87.2 MB | —
routing/param | 84.5 MB | 82.3 MB | 89.4 MB | — | 92.0 MB | —
routing/many-routes | 93.4 MB | 83.8 MB | 90.5 MB | — | 96.7 MB | —
json/echo | 84.7 MB | 82.2 MB | 87.1 MB | — | 85.4 MB | —
validation/body | 97.5 MB | 97.5 MB | 97.4 MB | — | 96.8 MB | —
request/query | 89.7 MB | 89.5 MB | 88.5 MB | — | 89.4 MB | —
hooks/auth | 96.5 MB | 91.9 MB | 92.6 MB | — | 94.1 MB | —
errors/not-found | 86.5 MB | 82.0 MB | 85.2 MB | — | 93.9 MB | —
response/text | 83.6 MB | 83.6 MB | 87.7 MB | — | 87.5 MB | —

## Overall average (mean across all 9 scenarios)

BurgerAPI: 118,383 req/s (1 win of 9)  
Elysia: 118,521 req/s (5 wins of 9)  
Elysia 2: 118,737 req/s (3 wins of 9)  
Hono 5: 111,435 req/s (0 wins of 9)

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
