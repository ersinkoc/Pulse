import {
  batch,
  computed,
  createPulse,
  effect,
  PulseError,
  signal,
  stream,
  type Computed,
  type PulseKernel,
  type PulsePlugin,
  type Signal,
  type Stream,
} from '@oxog/pulse';
import { signalWithHistory } from '@oxog/pulse/plugins';
import { filter, map } from '@oxog/pulse/operators';
import { toSvelteStore } from '@oxog/pulse/svelte';

export const count: Signal<number> = signal(1);
export const doubled: Computed<number> = computed(() => count.get() * 2);
export const stop = effect(() => void doubled.get());
batch(() => count.set(2));
export const numbers: Stream<number> = stream<number>();
export const labels: Stream<string> = numbers
  .pipe(filter((n: number) => n > 0))
  .pipe(map((n: number) => `#${n}`));
export const history = signalWithHistory(0);
export const store = toSvelteStore(count);
const plugin: PulsePlugin = { name: 'noop', version: '1.0.0', install() {} };
export const kernel: PulseKernel = createPulse();
kernel.use(plugin);
export const isPulseError: boolean = new Error('x') instanceof PulseError;
