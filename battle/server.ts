import { loadChallenger } from './contestants';
import { serveScenario } from './serve';
import type { ContestantName } from './types';

await serveScenario(await loadChallenger(process.argv[3] as ContestantName));
