/**
 * @fileoverview Basic signal usage example
 * Run with: npx tsx examples/01-basic/01-signal-basics.ts
 */

import { signal, computed, effect, batch } from '../../src/index';

// Create a signal with initial value
const count = signal(0, { name: 'counter' });

// Create a computed signal
const doubled = computed(() => count.get() * 2, { name: 'doubled' });

// Create an effect
const dispose = effect(() => {
  console.log(`Count: ${count.get()}, Doubled: ${doubled.get()}`);
});
// Output: Count: 0, Doubled: 0

// Update the signal
count.set(5);
// Output: Count: 5, Doubled: 10

// Update with function
count.update(n => n + 1);
// Output: Count: 6, Doubled: 12

// Use value property (Preact/Vue style)
console.log(count.value); // 6
count.value = 10;
// Output: Count: 10, Doubled: 20

// Batch multiple updates
const firstName = signal('John');
const lastName = signal('Doe');
const fullName = computed(() => `${firstName.get()} ${lastName.get()}`);

effect(() => {
  console.log(`Full name: ${fullName.get()}`);
});
// Output: Full name: John Doe

batch(() => {
  firstName.set('Jane');
  lastName.set('Smith');
});
// Output: Full name: Jane Smith (only one effect run)

// Clean up
dispose();
