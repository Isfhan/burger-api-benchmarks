# BurgerAPI Overhead — In-Process Fetch Handler Comparison

_Generated 2026-12-17 · Bun 1.4.5 · win32/x64 · Intel(R) Core(TM) i5-14400F_
**Frameworks:** BurgerAPI 1.0.0-beta.7 (4a5e4fb, clean) · Elysia 1.4.32 · Elysia 2 2.0.0-rc.9 · Hono 4.13.27 · Hono 5 5.0.3
**Method:** each contestant ran in its own process; 50,000 warm-up iterations, then 5 timed rounds of 300,000 iterations. Every iteration awaits the handler and reads the response body (`await res.text()`). Cells show the mean of the rounds with the ops/s min–max spread in parentheses.
**Request reuse:** bodyless requests are prebuilt once outside the timed loop; POST requests are rebuilt per iteration for every contestant (a body can be read only once), so the same construction cost is paid by all.
**Correctness gate:** identical to the HTTP battle — each contestant's handler was probed once before warm-up; status, content-type and body had to match the expected response, and validation scenarios had to reject an invalid body with a 4xx. A `FAIL` cell was not measured.
**Skipped:** Express — not fetch-based, so it has no in-process `Request → Response` handler to measure.

## Per scenario

### routing/static — Static GET route returning a small JSON body

Contestant | Throughput | ns/op (mean)
--- | --- | ---
BurgerAPI | 2,148,957 ops/s (1,852,811–2,247,125) | 468
Elysia | 2,857,926 ops/s (2,680,670–2,913,589) | 350
Elysia 2 | 2,281,183 ops/s (2,193,370–2,337,865) | 439
Hono | 1,363,130 ops/s (1,352,389–1,377,560) | 734
Hono 5 | 1,568,324 ops/s (1,520,361–1,611,424) | 638

### routing/param — Dynamic GET route with one :param returning JSON

Contestant | Throughput | ns/op (mean)
--- | --- | ---
BurgerAPI | 1,524,495 ops/s (1,488,939–1,546,201) | 656
Elysia | 1,672,682 ops/s (1,483,049–1,808,634) | 601
Elysia 2 | 1,854,322 ops/s (1,831,450–1,895,197) | 539
Hono | 1,088,232 ops/s (1,009,677–1,132,556) | 920
Hono 5 | 1,216,712 ops/s (1,174,535–1,234,818) | 822

### routing/many-routes — App with 100 static + 100 parameterized routes, one param route hit

Contestant | Throughput | ns/op (mean)
--- | --- | ---
BurgerAPI | 1,670,893 ops/s (1,641,408–1,701,571) | 599
Elysia | 1,908,382 ops/s (1,824,818–1,994,859) | 524
Elysia 2 | 1,912,390 ops/s (1,800,230–1,985,096) | 524
Hono | 755,440 ops/s (612,352–810,895) | 1338
Hono 5 | 890,392 ops/s (869,072–908,494) | 1123

### json/echo — GET returning a JSON object (serialization overhead)

Contestant | Throughput | ns/op (mean)
--- | --- | ---
BurgerAPI | 2,043,132 ops/s (1,987,251–2,104,328) | 490
Elysia | 2,315,400 ops/s (2,163,494–2,414,324) | 433
Elysia 2 | 1,961,028 ops/s (1,789,301–2,063,228) | 511
Hono | 1,297,966 ops/s (1,239,636–1,353,740) | 771
Hono 5 | 1,492,351 ops/s (1,408,043–1,545,976) | 671

### validation/body — POST with JSON body parsing + real schema validation, echoing the body

Contestant | Throughput | ns/op (mean)
--- | --- | ---
BurgerAPI | 596,898 ops/s (591,055–604,640) | 1675
Elysia | 579,125 ops/s (555,406–597,596) | 1728
Elysia 2 | 581,089 ops/s (568,297–592,177) | 1721
Hono | 374,010 ops/s (365,509–381,748) | 2675
Hono 5 | 394,619 ops/s (381,454–406,566) | 2535

### request/query — GET reading two query string values through each framework query API

Contestant | Throughput | ns/op (mean)
--- | --- | ---
BurgerAPI | 1,568,666 ops/s (1,502,057–1,640,551) | 638
Elysia | 1,866,865 ops/s (1,833,516–1,893,800) | 536
Elysia 2 | 1,703,487 ops/s (1,569,659–1,795,892) | 588
Hono | 926,332 ops/s (853,100–949,942) | 1081
Hono 5 | 1,004,897 ops/s (963,794–1,030,375) | 996

### hooks/auth — GET guarded by a before-handler hook that checks the Authorization header

Contestant | Throughput | ns/op (mean)
--- | --- | ---
BurgerAPI | 1,686,304 ops/s (1,657,379–1,730,024) | 593
Elysia | 1,821,743 ops/s (1,752,713–1,863,865) | 549
Elysia 2 | 1,854,883 ops/s (1,775,982–1,915,813) | 540
Hono | 838,896 ops/s (821,865–852,998) | 1192
Hono 5 | 806,806 ops/s (780,195–823,508) | 1240

### errors/not-found — Request to an unregistered path on a single-route app (404)

Contestant | Throughput | ns/op (mean)
--- | --- | ---
BurgerAPI | 2,496,534 ops/s (2,321,329–2,560,704) | 401
Elysia | 4,206,391 ops/s (3,848,389–4,363,465) | 238
Elysia 2 | 2,552,976 ops/s (2,370,209–2,620,760) | 392
Hono | 1,110,848 ops/s (1,076,616–1,136,528) | 901
Hono 5 | 1,234,836 ops/s (1,200,740–1,254,484) | 810

### response/text — GET returning a plain-text body

Contestant | Throughput | ns/op (mean)
--- | --- | ---
BurgerAPI | 1,828,295 ops/s (1,753,217–1,896,918) | 547
Elysia | 2,057,404 ops/s (1,810,351–2,165,332) | 488
Elysia 2 | 1,688,478 ops/s (1,523,293–1,778,869) | 594
Hono | 1,349,524 ops/s (1,314,413–1,376,441) | 741
Hono 5 | 1,492,390 ops/s (1,437,435–1,545,639) | 670

## Overall mean (mean of the per-scenario means)

Contestant | Throughput | ns/op
--- | --- | ---
BurgerAPI | 1,729,353 ops/s | 674
Elysia | 2,142,880 ops/s | 605
Elysia 2 | 1,821,093 ops/s | 650
Hono | 1,011,598 ops/s | 1150
Hono 5 | 1,122,370 ops/s | 1056

## Failed correctness checks

None. Every contestant passed the correctness gate.

## How to read this

This benchmark removes the network and the HTTP server: it calls each
framework's public in-process handler directly, so it measures framework
overhead alone. It is the right lens now that the HTTP battle is at parity
(Bun's single-thread HTTP ceiling dominates there).

> Footnote: BurgerAPI's Bun `serve()` path is not measured here. On Bun,
> `serve()` uses native per-method `routes` (static + `:param` + `*`) and
> never enters this fetch handler for matched paths. This benchmark measures the
> portable fetch path — `burger.fetchHandler()` / `toFetchHandler()` — the
> same code that runs on Cloudflare Workers, Deno, Vercel and node-server.
> Elysia and Hono numbers are their public in-process handlers
> (`app.handle` / `app.fetch`).
