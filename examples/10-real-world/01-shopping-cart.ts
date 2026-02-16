/**
 * @fileoverview Shopping cart with signals and computed
 * Run with: npx tsx examples/10-real-world/01-shopping-cart.ts
 */

import { signal, computed, effect, batch } from '../../src/index';

// Types
interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

// State
const cartItems = signal<CartItem[]>([], { name: 'cartItems' });
const discountPercent = signal(0, { name: 'discountPercent' });

// Computed values
const subtotal = computed(() => {
  return cartItems.get().reduce((sum, item) => sum + item.price * item.quantity, 0);
}, { name: 'subtotal' });

const discount = computed(() => {
  return subtotal.get() * (discountPercent.get() / 100);
}, { name: 'discount' });

const total = computed(() => {
  return subtotal.get() - discount.get();
}, { name: 'total' });

const itemCount = computed(() => {
  return cartItems.get().reduce((sum, item) => sum + item.quantity, 0);
}, { name: 'itemCount' });

// UI effect (in real app, this would update React/Vue)
effect(() => {
  console.log('\n=== Cart Summary ===');
  console.log(`Items: ${itemCount.get()}`);
  console.log(`Subtotal: $${subtotal.get().toFixed(2)}`);
  if (discountPercent.get() > 0) {
    console.log(`Discount (${discountPercent.get()}%): -$${discount.get().toFixed(2)}`);
  }
  console.log(`Total: $${total.get().toFixed(2)}`);
});

// Helper functions
function addItem(item: CartItem) {
  batch(() => {
    const items = cartItems.get();
    const existing = items.find(i => i.id === item.id);
    
    if (existing) {
      existing.quantity += item.quantity;
      cartItems.set([...items]);
    } else {
      cartItems.set([...items, item]);
    }
  });
}

function removeItem(id: string) {
  cartItems.set(cartItems.get().filter(item => item.id !== id));
}

function updateQuantity(id: string, quantity: number) {
  const items = cartItems.get();
  const item = items.find(i => i.id === id);
  if (item) {
    item.quantity = Math.max(0, quantity);
    cartItems.set([...items]);
  }
}

function applyDiscount(percent: number) {
  discountPercent.set(Math.min(100, Math.max(0, percent)));
}

// Demo
console.log('Adding items to cart...');

addItem({ id: '1', name: 'Widget', price: 9.99, quantity: 2 });
addItem({ id: '2', name: 'Gadget', price: 19.99, quantity: 1 });
addItem({ id: '3', name: 'Doohickey', price: 4.99, quantity: 3 });

console.log('\nApplying 10% discount...');
applyDiscount(10);

console.log('\nUpdating quantity...');
updateQuantity('1', 3);

console.log('\nRemoving item...');
removeItem('3');

console.log('\nCart operations complete!');
