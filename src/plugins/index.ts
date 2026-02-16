/**
 * @fileoverview Optional plugins barrel export
 * @module @oxog/pulse/plugins
 */

export {
  persist,
  persistedSignal,
  clearPersisted,
  getPersisted,
  PersistPlugin,
} from './optional/persist-plugin';

export {
  withHistory,
  signalWithHistory,
  HistoryPlugin,
} from './optional/history-plugin';
