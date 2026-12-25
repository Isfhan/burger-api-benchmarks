import { battleScenarios } from './registry';
import { runBattle } from './runner';
import { collectMetadata } from '../src/system';
import { collectFrameworkVersions } from './versions';
import { renderBuildComparison, writeBattleReport } from './report';
import { requireAotSupport } from './compile';
import { createPinPlan } from '../src/affinity';
import { CONTESTANT_ORDER, CONTESTANT_LABEL, type ContestantName } from './types';

const VALID_PROFILES = ['default', 'quick', 'ci', 'full'];

interface CliOptions {
  selector?: string | undefined;
  profile: string;
  runs: number;
  seed: number;
  targets?: ContestantName[] | undefined;
  pin: boolean;
  aot: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  let profile = 'default';
  let runs = 1;
  let seed: number | undefined;
  let targets: ContestantName[] | undefined;
  let pin = true;
  let aot = false;
  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--profile') {
      profile = argv[++i] ?? 'default';
    } else if (arg.startsWith('--profile=')) {
      profile = arg.slice('--profile='.length);
    } else if (arg === '--runs') {
      runs = Number(argv[++i]);
    } else if (arg.startsWith('--runs=')) {
      runs = Number(arg.slice('--runs='.length));
    } else if (arg === '--pin') {
      pin = true;
    } else if (arg === '--no-pin') {
      pin = false;
    } else if (arg === '--aot') {
      aot = true;
    } else if (arg === '--target') {
      targets = parseTargets(argv[++i] ?? '');
    } else if (arg.startsWith('--target=')) {
      targets = parseTargets(arg.slice('--target='.length));
    } else if (arg === '--seed') {
      seed = Number(argv[++i]);
    } else if (arg.startsWith('--seed=')) {
      seed = Number(arg.slice('--seed='.length));
    } else {
      positionals.push(arg);
    }
  }

  if (!VALID_PROFILES.includes(profile)) {
    console.error(
      `Unknown profile "${profile}". Valid profiles: ${VALID_PROFILES.join(', ')}`,
    );
    process.exit(1);
  }
  if (!Number.isInteger(runs) || runs < 1) {
    console.error(`Invalid --runs "${runs}". Expected a positive integer.`);
    process.exit(1);
  }
  if (seed === undefined || !Number.isFinite(seed)) {
    seed = Math.floor(Math.random() * 0xffffffff);
  } else {
    seed = seed >>> 0;
  }

  return { selector: positionals[0], profile, runs, seed, targets, pin, aot };
}

function parseTargets(value: string): ContestantName[] {
  const names = value.split(',').map((part) => part.trim()).filter(Boolean);
  const bad = names.filter((n) => !CONTESTANT_ORDER.includes(n as ContestantName));
  if (names.length === 0 || bad.length > 0) {
    console.error(`Invalid --target "${value}". Valid targets: ${CONTESTANT_ORDER.join(', ')}`);
    process.exit(1);
  }
  return names as ContestantName[];
}

function selectScenarios(selector?: string) {
  if (!selector) return battleScenarios;
  if (battleScenarios.some((s) => s.group === selector)) {
    return battleScenarios.filter((s) => s.group === selector);
  }
  const one = battleScenarios.find((s) => s.id === selector);
  if (one) return [one];
  console.error(`Unknown battle scenario or group: "${selector}"`);
  process.exit(1);
}

const { selector, profile, runs, seed, targets, pin, aot } = parseArgs(process.argv.slice(2));
if (aot) requireAotSupport();
const selected = selectScenarios(selector);
// Pinned by default: halves run-to-run noise on a single machine.
const pinPlan = pin ? createPinPlan() : undefined;
if (pin && !pinPlan) {
  console.log('CPU pinning unavailable here (needs Windows or Linux, 4+ CPUs); running unpinned.');
}

console.log(
  `BurgerAPI Battle — running ${selected.length} scenario(s) with profile "${profile}" (runs: ${runs}, seed: ${seed})`,
);
console.log(
  `Contestants: ${(targets ?? CONTESTANT_ORDER).map((c) => CONTESTANT_LABEL[c]).join(' · ')} (all on Bun)\n`,
);

const meta = await collectMetadata(profile);
const versions = await collectFrameworkVersions();
const outcome = await runBattle(selected, { profile, runs, seed, targets, pin: pinPlan, aot });
const dir = await writeBattleReport(meta, outcome, versions);
if (aot) console.log(`\nNormal vs compiled\n\n${renderBuildComparison(outcome.results)}`);
console.log(`\nBattle report written to ${dir}/`);
console.log('Show it in the README with: bun run readme');
