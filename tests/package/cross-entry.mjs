// Runs against the installed package (scripts/check-package.mjs).
import assert from 'node:assert/strict';
import { computed, signal } from '@oxog/pulse';
import { fromSvelteStore } from '@oxog/pulse/svelte';
import { useSignal } from '@oxog/pulse/react';
import { toVueRef } from '@oxog/pulse/vue';

// Entry points share one reactive core.
let push;
const store = {
  subscribe(run) {
    run(1);
    push = run;
    return () => {};
  },
};
const fromStore = fromSvelteStore(store, 0);
const scaled = computed(() => fromStore.get() * 10);
assert.equal(scaled.get(), 10);
push(2);
assert.equal(scaled.get(), 20);

// Framework adapters load from ESM.
assert.equal(typeof useSignal, 'function');
const count = signal(1);
const ref = toVueRef(count);
count.set(2);
assert.equal(ref.value, 2);
console.log('ESM cross-entry ok');
