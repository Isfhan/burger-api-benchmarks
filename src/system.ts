import { realpathSync } from 'node:fs';
import os from 'node:os';
import type { ReportMeta } from './types';

async function readFileText(path: string): Promise<string | null> {
  try {
    const file = Bun.file(path);
    if (!(await file.exists())) return null;
    return await file.text();
  } catch {
    return null;
  }
}

async function spawnText(args: string[]): Promise<string | null> {
  try {
    const proc = Bun.spawn(args, { stdout: 'pipe', stderr: 'pipe' });
    const text = await new Response(proc.stdout).text();
    await proc.exited;
    return text.trim();
  } catch {
    return null;
  }
}

async function detectCpu(): Promise<string> {
  if (process.platform === 'linux') {
    const txt = await readFileText('/proc/cpuinfo');
    if (txt) {
      const m = txt.match(/model name\s*:\s*(.+)/);
      if (m) return m[1].trim();
    }
  }
  if (process.platform === 'darwin') {
    const out = await spawnText(['sysctl', '-n', 'machdep.cpu.brand_string']);
    if (out) return out;
  }
  if (process.platform === 'win32') {
    if (process.env.PROCESSOR_IDENTIFIER) {
      const name = await spawnText([
        'powershell',
        '-NoProfile',
        '-Command',
        '(Get-CimInstance Win32_Processor).Name',
      ]);
      if (name) return name.trim();
      return process.env.PROCESSOR_IDENTIFIER;
    }
  }
  return String(process.arch);
}

async function detectMemory(): Promise<string> {
  if (process.platform === 'linux') {
    const txt = await readFileText('/proc/meminfo');
    if (txt) {
      const m = txt.match(/MemTotal:\s*(\d+)\s*kB/);
      if (m) return `${(Number(m[1]) / 1024 / 1024).toFixed(1)} GB`;
    }
  }
  if (process.platform === 'darwin') {
    const out = await spawnText(['sysctl', '-n', 'hw.memsize']);
    if (out) return `${(Number(out) / 1024 / 1024 / 1024).toFixed(1)} GB`;
  }
  if (process.platform === 'win32') {
    const out = await spawnText([
      'powershell',
      '-NoProfile',
      '-Command',
      '(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory',
    ]);
    if (out && /^\d+$/.test(out)) {
      return `${(Number(out) / 1024 / 1024 / 1024).toFixed(1)} GB`;
    }
  }
  return 'unknown';
}


/**
 * Resolves the linked burger-api working copy and records which framework
 * commit was actually measured, plus whether it had uncommitted changes.
 */
async function collectFrameworkGit(): Promise<{
  burgerApiCommit: string;
  burgerApiDirty: boolean;
}> {
  let dir: string;
  try {
    dir = realpathSync('node_modules/burger-api');
  } catch {
    return { burgerApiCommit: 'unknown', burgerApiDirty: false };
  }
  const burgerApiCommit =
    (await spawnText(['git', '-C', dir, 'rev-parse', '--short', 'HEAD'])) ||
    'unknown';
  const status = await spawnText(['git', '-C', dir, 'status', '--porcelain']);
  return { burgerApiCommit, burgerApiDirty: status !== null && status.length > 0 };
}

/** Collects reproducible environment metadata for a benchmark run. */
export async function collectMetadata(profile: string): Promise<ReportMeta> {
  const pkgText = await readFileText('node_modules/burger-api/package.json');
  let burgerApiVersion = 'unknown';
  if (pkgText) {
    try {
      burgerApiVersion = JSON.parse(pkgText).version ?? 'unknown';
    } catch {
      /* keep unknown */
    }
  }

  const gitCommit = (await spawnText(['git', 'rev-parse', 'HEAD'])) ?? 'unknown';
  const { burgerApiCommit, burgerApiDirty } = await collectFrameworkGit();
  // Local date, so it matches the report folder name.
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  return {
    burgerApiVersion,
    burgerApiCommit,
    burgerApiDirty,
    bunVersion: Bun.version,
    os: String(process.platform),
    arch: String(process.arch),
    cpu: await detectCpu(),
    cores: os.cpus().length,
    memory: await detectMemory(),
    date,
    gitCommit,
    profile,
  };
}
