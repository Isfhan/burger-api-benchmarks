/**
 * CPU pinning for battles: the server and the load generator run on
 * separate logical CPUs so they stop competing for the same cores.
 *
 * The server gets the first quarter of the logical CPUs (at least 2), the
 * load generator gets the rest. The runner pins itself to the client CPUs,
 * so every load-generator process it starts inherits them; each server is
 * then moved to the server CPUs. Windows (`ProcessorAffinity`) and Linux
 * (`taskset`) only; other platforms run unpinned.
 */

export interface PinPlan {
  /** Bit mask of the logical CPUs for the server. */
  server: bigint;
  /** Bit mask of the logical CPUs for the load generator. */
  client: bigint;
  /** Human-readable split, e.g. `server 0-3 · client 4-15`. */
  label: string;
}

function maskOf(from: number, to: number): bigint {
  let mask = 0n;
  for (let i = from; i <= to; i++) mask |= 1n << BigInt(i);
  return mask;
}

/** The server/client split for this machine, or undefined when unsupported. */
export function createPinPlan(cpus = navigator.hardwareConcurrency): PinPlan | undefined {
  if (process.platform !== 'win32' && process.platform !== 'linux') return undefined;
  if (!cpus || cpus < 4) return undefined;
  const serverCount = Math.max(2, Math.floor(cpus / 4));
  return {
    server: maskOf(0, serverCount - 1),
    client: maskOf(serverCount, cpus - 1),
    label: `server ${0}-${serverCount - 1} · client ${serverCount}-${cpus - 1}`,
  };
}

/** Pins a running process (all its threads) to `mask`. */
export async function pinProcess(pid: number, mask: bigint): Promise<void> {
  const cmd =
    process.platform === 'win32'
      ? [
          'powershell',
          '-NoProfile',
          '-Command',
          `(Get-Process -Id ${pid}).ProcessorAffinity = ${mask.toString()}`,
        ]
      : ['taskset', '-a', '-p', mask.toString(16), String(pid)];
  const proc = Bun.spawn(cmd, { stdout: 'ignore', stderr: 'pipe' });
  const err = await new Response(proc.stderr).text();
  if ((await proc.exited) !== 0) {
    throw new Error(`Could not pin process ${pid}: ${err.trim()}`);
  }
}
