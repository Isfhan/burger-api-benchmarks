import type { BenchConfig } from '../src/types';

const config: BenchConfig = {
  profile: 'default',
  connections: 256,
  durationSec: 5,
  warmupSec: 2,
  timeoutSec: 30,
};

export default config;
