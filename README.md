<h1 align="center">BurgerAPI Benchmarks</h1>

<p align="center">
  The official, reproducible benchmark suite for <a href="https://burger-api.com">BurgerAPI</a>,<br />
  the AI-native, file-based API framework for Bun.
</p>

<p align="center">
  <a href="https://github.com/Isfhan/burger-api"><b>Framework</b></a> ·
  <a href="https://burger-api.com"><b>Docs</b></a> ·
  <a href="#latest-results"><b>Latest results</b></a> ·
  <a href="#run-it-yourself"><b>Run it yourself</b></a>
</p>

<p align="center">
  <img alt="Bun" src="https://img.shields.io/badge/runtime-Bun%20%E2%89%A5%201.4.4-f9f1e1" />
  <img alt="Load generator" src="https://img.shields.io/badge/load-Bombardier-ff9f1c" />
  <img alt="Contestants" src="https://img.shields.io/badge/contestants-BurgerAPI%20·%20Elysia%202%20·%20Hono%205%20·%20Hyper-555" />
</p>

---

Performance is a feature, so it gets measured the same way every time, in the open.
This repo is the **only** place BurgerAPI performance is measured. The framework
repo ships no benchmark code and no numbers.

It has three tools:

| Tool | Command | What it answers |
|---|---|---|
| **Core suite** | `bun run bench` | How does BurgerAPI behave under HTTP load, feature by feature? |
| **Battle** | `bun run battle` | How does BurgerAPI compare with other Bun frameworks over real HTTP? |
| **Overhead** | `bun run overhead` | How much work does each framework's fetch handler do, with no network at all? |

## Latest results

<!-- RESULTS:START -->
Measured on 2026-12-26 on Windows, Intel Core i5-14400F, Bun 1.5.0, BurgerAPI 1.0.0-beta.13 (`f2cb495`). 3 runs per contestant, server and load generator on separate CPUs (server 0-3 · client 4-15). The same test moved by 1.7% between runs in the middle case and 6.5% in the worst. Full tables with latency, startup and memory: [battle report](reports/battle/2026-12-26-0214/summary.md).

**HTTP battle** (requests per second over real HTTP, average of 9 scenarios, higher is better)

| Framework | req/s | Slowest to fastest run | vs fastest | Result |
|---|---:|---:|---:|---|
| Elysia 2 | 121,219 | 120,827 to 121,899 | — | tie for fastest |
| Hyper (minimal) | 120,770 | 120,330 to 121,445 | -0.4% ± 1.9 | tie for fastest |
| **BurgerAPI** | 120,490 | 119,619 to 121,150 | -0.6% ± 2.8 | tie for fastest |
| Hyper (default) | 110,434 | 110,314 to 110,513 | -8.9% ± 1.1 | slower |
| Hono 5 | 110,049 | 109,694 to 110,412 | -9.2% ± 1.4 | slower |

"±" is the 95% range. A tie means the runs cannot separate the frameworks: the real difference could be zero.

<details>
<summary>Per scenario (req/s, bold = fastest or tied for it)</summary>

| Scenario | BurgerAPI | Elysia 2 | Hono 5 | Hyper (default) | Hyper (minimal) |
|---|---:|---:|---:|---:|---:|
| routing/static | **126,845** | **127,090** | 116,288 | 114,051 | **128,551** |
| routing/param | **124,026** | **125,407** | 112,276 | 112,225 | **125,457** |
| routing/many-routes | **116,891** | **118,696** | 106,833 | 105,379 | **118,193** |
| json/echo | **125,424** | **126,526** | 115,040 | 112,340 | **126,835** |
| validation/body | **105,567** | **105,216** | 97,699 | **104,145** | **105,795** |
| request/query | **120,172** | **121,022** | 110,025 | 108,835 | **121,767** |
| hooks/auth | **119,746** | **118,554** | 105,845 | 110,417 | **120,068** |
| errors/not-found | 122,016 | **124,424** | 110,385 | 110,208 | 116,938 |
| response/text | **123,722** | **124,030** | 116,052 | 116,309 | **123,331** |

</details>
<!-- RESULTS:END -->

## How the comparison stays fair

- **Same route shape.** Every contestant implements the same `BattleRouteSpec`
  for each scenario, so the difference is framework overhead, not app code.
- **Correctness first.** Before warm-up, each contestant must return the
  expected status, `content-type` and body. The 404 scenario checks only the
  status, because each framework has its own 404 body. Validation scenarios must
  also reject a bad body with a 4xx. A wrong answer shows as `FAIL`.
- **Checked under load too.** Any response with the wrong kind of status, or more
  than 0.1% dropped requests, also shows as `FAIL`. Smaller numbers of dropped
  requests are listed in the report.
- **Ties are called ties.** Frameworks are compared run by run. When the
  difference could be zero (95% confidence), the result is a tie.
- **Plain Bun as the limit.** `Bun.serve` without a framework runs the same
  scenarios. It shows how much speed is left to win, and it is not ranked.
- **Fresh process per contestant.** Each server (and each overhead run) starts in
  its own process and loads only its own framework, so neither JIT state nor
  startup time and memory leak between frameworks.
- **Shuffled order.** Contestants run in a seeded random order per scenario. The
  seed is printed, so `--seed` reproduces a run. `--runs N` repeats everything
  and reports the mean plus the min to max spread.
- **Separate CPUs.** The server and bombardier run on separate logical CPUs
  (server on the first quarter, bombardier on the rest), so they do not compete
  for the same cores. This halves run-to-run noise. Windows and Linux only;
  `--no-pin` turns it off.
- **Real validators.** BurgerAPI uses a Zod route schema, Elysia uses TypeBox,
  Hono uses Zod through its validator, Hyper uses a Zod route schema.
- **Defaults and bare mode.** Hyper adds security headers and request checks by
  default, which costs throughput. It runs twice: with its defaults, and with
  its `MINIMAL_SECURITY` preset, called "Hyper (minimal)". The other frameworks do
  not add these checks by default either. A new Hyper app uses the defaults.
- **Same bind address.** Every server uses Bun's default address. On Windows,
  binding `0.0.0.0` alone costs about 20%. Hyper's own `listen()` does that in
  production, so we start Hyper with `Bun.serve` instead, which helps it here.
- **Same runtime.** Everything runs on Bun.
- **Versions in every report.** Installed versions are read from `node_modules`
  at runtime and printed in the header, along with the BurgerAPI commit, Bun
  version, OS, CPU and memory.

## Contestants

| Column | Package | Version |
|---|---|---|
| BurgerAPI | `burger-api` (your local working copy, linked) | current `main` |
| Elysia 2 | `elysia2` → `npm:elysia@2.0.0-rc.13` | 2.0.0-rc.13 |
| Hono 5 | `hono5` → `npm:hono@5.0.5` | 5.0.5 |
| Hyper (default) | vendored in `battle/vendor/hyper` | 1.5.1 |
| Hyper (minimal) | same, with `MINIMAL_SECURITY` | 1.5.1 |
| Plain Bun | `Bun.serve`, no framework | your Bun version |

To bump a version, edit `package.json` and run `bun install`. Hyper is not an npm
package; see [battle/vendor/hyper](battle/vendor/hyper/README.md).

## Run it yourself

**You need:** [Bun](https://bun.sh) 1.4.4 or newer and
[Bombardier](https://github.com/codesenberg/bombardier) on your `PATH`.

```sh
go install github.com/codesenberg/bombardier@latest   # or: brew install bombardier
bombardier --version
```

**Set up** with the framework checked out next to this repo:

```sh
# once, in the framework package
cd ../burger-api/packages/burger-api && bun install && bun run build && bun link

# in this repo
bun link burger-api
bun install
```

To benchmark a published release instead, set `"burger-api": "^1.0.0-beta"` in
`package.json` and run `bun install`.

### Battle

```sh
bun run battle                  # every scenario, default profile
bun run battle routing          # one group
bun run battle routing/static   # one scenario
bun run battle --profile quick  # quick | ci | full | default
bun run battle --runs 10        # repeat; use this for a result in this README
bun run battle --seed 42        # reproduce a contestant order
bun run battle --target burger,elysia2   # some contestants only
bun run battle --no-pin         # let server and bombardier share CPUs
bun run battle --aot            # also run every framework compiled
bun run readme                  # show the newest full battle in this README
```

| Scenario | What it measures |
|---|---|
| `routing/static` | Static GET returning a small JSON body |
| `routing/param` | GET with one `:param` |
| `routing/many-routes` | 100 static + 100 param routes, then one param route |
| `json/echo` | JSON serialization of a small object |
| `validation/body` | `{ name: string, age: number }` body validation, echoing the result |
| `request/query` | Reading two query values |
| `hooks/auth` | A before-handler hook checking `Authorization: Bearer bench` |
| `errors/not-found` | An unregistered path (404) |
| `response/text` | A plain-text response |

Each run reports req/s, p99 latency, startup time and memory after load. The p99
is measured at full load, so it mostly shows waiting in line, not how fast one
request is.

### Overhead

Over HTTP, every fast framework hits Bun's server ceiling, so the battle stops
showing differences. The overhead tool skips the network: it calls each
framework's in-process handler directly with a `Request` and reads the body.

```sh
bun run overhead                        # every scenario, 5 rounds of 300k calls
bun run overhead routing/param          # one scenario
bun run overhead --target burger,hono5  # some contestants only
bun run overhead --iterations 100000 --warmup 20000 --rounds 3
bun run overhead --aot                  # also run every framework compiled
```

It measures BurgerAPI `fetchHandler()` (the portable path used on Cloudflare
Workers, Deno, Vercel and Node), Elysia `app.handle()`, and Hono and Hyper
`fetch()`. On Bun, BurgerAPI's `serve()` uses
Bun's native routes and does not go through this handler, so the battle is the
better measure of that path.

### Normal vs compiled

`--aot` works with both tools (Bun 1.5 or newer). It runs each framework twice:
normally (`bun file.ts`) and as an executable made by `bun compile`, which turns
the code into machine code ahead of time. The report then starts with a
"Normal vs compiled" table.

- Each executable contains one framework and is compiled again on every run.
- Each executable is started once before measuring, and the battle also loads it
  for one second. On Windows the first start of a new file is slow, and its
  first run under load reports up to 150 MB of extra memory.
- A framework that does not compile shows as `FAIL`; the others still run.
- The results table in this README shows normal runs only.

### Core suite

```sh
bun run bench                   # every scenario
bun run bench validation        # one category
bun run bench routing/static    # one scenario
bun run bench --profile full
```

| Category | Scenarios |
|---|---|
| routing | static, dynamic, wildcard, nested |
| validation | none, query, params, body, coerce, response |
| request | query-parsing, response-mutation, json |
| errors | 404, 405, validation |

### Profiles

| Profile | Connections | Duration | Warm-up |
|---|---|---|---|
| `default` | 256 | 5s | 2s |
| `quick` | 50 | 3s | 1s |
| `ci` | 128 | 8s | 2s |
| `full` | 512 | 30s | 5s |

## Reports

Runs write to `reports/` and raw Bombardier output to `results/`. Both are
gitignored. After a curated run, the maintainer commits only the newest battle
and overhead summaries (`git add -f`) and removes the older ones, so the repo
always shows one current result.

`bun run readme` rewrites the [Latest results](#latest-results) section from
the newest full battle (one that ran every scenario). It adds the overhead
table only when the newest overhead report measured the same BurgerAPI commit.
Pass a report folder to pick a specific battle:
`bun run readme reports/battle/<folder>`.

## Add a scenario

1. Create a file in a group folder, for example `scenarios/routing/my-case.ts`
   (or `battle/scenarios/` for the comparison).
2. Export a scenario with an `id`, `group`, `description`, `createApp()` and the
   `targets` to hit.
3. Add it to `scenarios/registry.ts` (or `battle/registry.ts`).

## Project layout

```text
battle/        cross-framework battle and overhead tools
  challengers/   one app per framework, same route shape
  scenarios/     battle scenarios
  vendor/        third-party source that is not on npm (Hyper)
configs/       benchmark profiles
scenarios/     core suite scenarios (BurgerAPI only)
src/           runner, Bombardier engine, reporters, system info
reports/       curated results (only the latest is committed)
```

See [AGENTS.md](./AGENTS.md) for the rules this repo follows.

## Related

- [burger-api](https://github.com/Isfhan/burger-api): the framework, CLI and MCP server
- [burger-api.com](https://burger-api.com): docs and blog
- [burger-api-website](https://github.com/Isfhan/burger-api-website): the website source
