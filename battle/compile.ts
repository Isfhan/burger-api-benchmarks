import { mkdir } from 'node:fs/promises';
import { challengerFile } from './contestants';
import { CONTESTANT_LABEL, type ContestantName } from './types';

const ROOT = `${import.meta.dir}/..`;
const OUT_DIR = `${ROOT}/.build/aot`;
/** First Bun version with `bun compile`. */
const MIN_BUN = '1.5.0';

/** What the compiled program does: serve HTTP, or time the in-process handler. */
const TOOLS = {
  server: `import { serveScenario as run } from '../../battle/serve';`,
  overhead: `import { measureScenario as run } from '../../battle/overhead-measure';`,
};

export type CompiledContestants = Map<
  ContestantName,
  { path: string } | { error: string }
>;

/** Stops with a clear message when this Bun has no `bun compile`. */
export function requireAotSupport(): void {
  if (Bun.semver.order(Bun.version, MIN_BUN) >= 0) return;
  console.error(`--aot needs Bun ${MIN_BUN} or newer (you have ${Bun.version}).`);
  process.exit(1);
}

/**
 * Compiles one executable per contestant with only that framework inside.
 * Always recompiles, so a changed framework is never measured from an old
 * file. A failed compile is recorded and does not stop the others.
 */
export async function compileContestants(
  tool: keyof typeof TOOLS,
  names: ContestantName[],
): Promise<CompiledContestants> {
  await mkdir(OUT_DIR, { recursive: true });
  const compiled: CompiledContestants = new Map();
  console.log('Compiling with `bun compile`:');

  for (const name of names) {
    const entry = `${OUT_DIR}/${tool}-${name}.ts`;
    const path = `${OUT_DIR}/${tool}-${name}${process.platform === 'win32' ? '.exe' : ''}`;
    await Bun.write(
      entry,
      `import * as challenger from '../../battle/challengers/${challengerFile(name)}';\n` +
        `${TOOLS[tool]}\n\nawait run(challenger);\n`,
    );
    const proc = Bun.spawn(
      [process.execPath, 'compile', '--no-script', entry, '--outfile', path],
      { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' },
    );
    const [out, err, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    if (code === 0) {
      // The first start of a new executable is slow (disk cache, virus scan), so
      // do it here. Without arguments the program exits at once. The battle also
      // needs a first run under load, see `breakIn` in runner.ts.
      await Bun.spawn([path], { stdout: 'ignore', stderr: 'ignore' }).exited;
      compiled.set(name, { path });
      const megabytes = Bun.file(path).size / 1024 / 1024;
      console.log(`  ${CONTESTANT_LABEL[name]}: ${megabytes.toFixed(1)} MB`);
    } else {
      const lines = `${err}\n${out}`.split('\n');
      const reason = lines.find((line) => line.startsWith('error:')) ?? `exit code ${code}`;
      compiled.set(name, { error: `compile failed: ${reason}` });
      console.log(`  ${CONTESTANT_LABEL[name]}: FAIL ${reason}`);
    }
  }
  return compiled;
}
