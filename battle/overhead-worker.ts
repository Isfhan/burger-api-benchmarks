import { loadChallenger } from './contestants';
import { measureScenario } from './overhead-measure';
import type { ContestantName } from './types';

await measureScenario(await loadChallenger(process.argv[3] as ContestantName));
