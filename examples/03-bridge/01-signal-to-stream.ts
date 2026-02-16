/**
 * @fileoverview Signal to Stream bridge example
 * Run with: npx tsx examples/03-bridge/01-signal-to-stream.ts
 */

import { signal, effect, stream, pipe } from '../../src/index';
import { debounce, distinctUntilChanged } from '../../src/plugins/optional/operators-plugin';

// Create a signal
const searchQuery = signal('', { name: 'searchQuery' });

// Convert signal to stream
const query$ = searchQuery.toStream();

// Apply stream operators
const debouncedQuery$ = pipe(
  query$,
  distinctUntilChanged(),
  debounce(300)
);

// Subscribe to the stream
debouncedQuery$.subscribe(query => {
  if (query.length > 0) {
    console.log(`Searching for: "${query}"`);
  }
});

// Simulate typing
console.log('Simulating search input...');

searchQuery.set('h');
searchQuery.set('he');
searchQuery.set('hel');
searchQuery.set('hell');
searchQuery.set('hello');

// Note: In real usage, you would use timers
// This is just demonstrating the API

console.log('Search query signal value:', searchQuery.get());

// Stream to Signal example
console.log('\n--- Stream to Signal ---');

const events$ = stream<string>();
const latestEvent = events$.toSignal('(none)');

// Subscribe to the signal
effect(() => {
  console.log(`Latest event: ${latestEvent.get()}`);
});
// Output: Latest event: (none)

// Push to stream, signal updates
events$.next('click');
// Output: Latest event: click

events$.next('scroll');
// Output: Latest event: scroll

console.log('Current signal value:', latestEvent.get());
// Output: scroll
