import { resetSignalState } from '../../src/plugins/core/signal-plugin';
import { resetDependencyGraph } from '../../src/core/dependency-graph';
import { resetScheduler } from '../../src/core/scheduler';
import { resetStreamState } from '../../src/plugins/core/stream-plugin';
import { resetDefaultKernel } from '../../src/kernel';

export function resetAllState(): void {
  resetSignalState();
  resetDependencyGraph();
  resetScheduler();
  resetStreamState();
  resetDefaultKernel();
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createTestSignal<T>(initialValue: T) {
  const { signal } = require('../../src/plugins/core/signal-plugin');
  return signal<T>(initialValue);
}

export function createTestStream<T>() {
  const { stream } = require('../../src/plugins/core/stream-plugin');
  return stream<T>();
}
