import type { Challenger, ContestantName } from './types';

/** The file in `battle/challengers/` that implements a contestant. */
export function challengerFile(name: ContestantName): string {
  return name === 'hyperMin' ? 'hyper-min' : name;
}

/**
 * Loads one contestant. Each process runs a single framework, so the others
 * must stay out of it: they would add to its startup time and memory.
 */
export async function loadChallenger(name: ContestantName): Promise<Challenger> {
  return (await import(`./challengers/${challengerFile(name)}.ts`)) as Challenger;
}
