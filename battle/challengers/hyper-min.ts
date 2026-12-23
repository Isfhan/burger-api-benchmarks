import * as hyper from './hyper';
import type { BattleRouteSpec } from '../types';

/** Hyper with its `MINIMAL_SECURITY` preset. */
export const createApp = (spec: BattleRouteSpec) => hyper.createApp(spec, true);
export const createHandler = (spec: BattleRouteSpec) => hyper.createHandler(spec, true);
