import pulse = require('@oxog/pulse');
import operators = require('@oxog/pulse/operators');

const count: pulse.Signal<number> = pulse.signal(1);
const doubled: pulse.Computed<number> = pulse.computed(() => count.get() * 2);
const words: pulse.Stream<string> = pulse
  .stream<number>()
  .pipe(operators.map((n: number) => String(n)));
const kernel: pulse.PulseKernel = pulse.createPulse();
void [doubled, words, kernel];
