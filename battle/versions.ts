/**
 * Framework versions shown in the battle report header. Read from each
 * installed package's `package.json` at runtime so the header always matches
 * what actually ran. Bump versions in `package.json` (then `bun install`).
 */
export interface FrameworkVersions {
  elysia: string;
  elysia2: string;
  hono: string;
  hono5: string;
  hyper: string;
  express: string;
  zodValidator: string;
}

async function readVersion(pkg: string): Promise<string> {
  try {
    const file = Bun.file(`node_modules/${pkg}/package.json`);
    if (!(await file.exists())) return 'unknown';
    const parsed = JSON.parse(await file.text()) as { version?: string };
    return parsed.version ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Hyper ships as copied source, so its version comes from its CLI's lock file.
 * Its registry can change the code without a new version, so the copy date is
 * part of the label.
 */
async function readHyperVersion(): Promise<string> {
  try {
    const lock = await Bun.file('battle/vendor/hyper/hyper.lock.json').json();
    const { version, installedAt } = lock.components.core;
    return `${version} (copied ${installedAt.slice(0, 10)})`;
  } catch {
    return 'unknown';
  }
}

export async function collectFrameworkVersions(): Promise<FrameworkVersions> {
  const [elysia, elysia2, hono, hono5, hyper, express, zodValidator] = await Promise.all([
    readVersion('elysia'),
    readVersion('elysia2'),
    readVersion('hono'),
    readVersion('hono5'),
    readHyperVersion(),
    readVersion('express'),
    readVersion('@hono/zod-validator'),
  ]);
  return { elysia, elysia2, hono, hono5, hyper, express, zodValidator };
}
