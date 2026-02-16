/**
 * @fileoverview Stream basics example
 * Run with: npx tsx examples/02-streams/01-stream-basics.ts
 */

import { stream, pipe } from '../../src/index';
import { map, filter, debounce, scan } from '../../src/plugins/optional/operators-plugin';

// Create a stream
const numbers$ = stream<number>();

// Subscribe to the stream
const unsub = numbers$.subscribe({
  next: (value) => console.log(`Received: ${value}`),
  error: (err) => console.error(`Error: ${err.message}`),
  complete: () => console.log('Stream completed!'),
});

// Push values
numbers$.next(1);
// Output: Received: 1
numbers$.next(2);
// Output: Received: 2
numbers$.next(3);
// Output: Received: 3

// Complete the stream
numbers$.complete();
// Output: Stream completed!

// Create another stream with operators
const clicks$ = stream<{ x: number; y: number }>();

// Functional pipe style
const result$ = pipe(
  clicks$,
  map(e => e.x),
  filter(x => x > 100),
  scan((acc, x) => acc + x, 0)
);

result$.subscribe(sum => console.log(`Sum of X > 100: ${sum}`));

// Simulate clicks
clicks$.next({ x: 50, y: 50 });   // Filtered out
clicks$.next({ x: 150, y: 150 }); // Sum: 150
clicks$.next({ x: 75, y: 75 });   // Filtered out
clicks$.next({ x: 200, y: 200 }); // Sum: 350

// Clean up
unsub();
