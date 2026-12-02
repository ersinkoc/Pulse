const assert = require('node:assert/strict');
const { computed } = require('@oxog/pulse');
const { fromSvelteStore } = require('@oxog/pulse/svelte');
const { useSignal } = require('@oxog/pulse/react');

let push;
const store = {
  subscribe(run) {
    run(1);
    push = run;
    return () => {};
  },
};
const scaled = computed(() => fromSvelteStore(store, 0).get() * 10);
assert.equal(scaled.get(), 10);
push(3);
assert.equal(typeof useSignal, 'function');
console.log('CJS cross-entry ok');
