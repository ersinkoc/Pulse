/**
 * @fileoverview Core modules barrel export
 * @module @oxog/pulse/core
 */

export {
  DependencyGraph,
  getDependencyGraph,
  resetDependencyGraph,
} from './dependency-graph';

export {
  Scheduler,
  getScheduler,
  resetScheduler,
  PRIORITY_HIGH,
  PRIORITY_NORMAL,
  PRIORITY_LOW,
} from './scheduler';

export type { EffectPriority } from './scheduler';

export {
  DisposalManager,
  getDisposalManager,
  resetDisposalManager,
} from './disposal';
