import { describe, it, expect, beforeEach } from 'vitest';
import v8 from 'node:v8';
import vm from 'node:vm';
import {
  DisposalManager,
  getDisposalManager,
  resetDisposalManager,
} from '../../../src/core/disposal';

function resource(onDispose?: () => void) {
  const r = {
    disposed: false,
    dispose() {
      r.disposed = true;
      onDispose?.();
    },
  };
  return r;
}

describe('DisposalManager', () => {
  let manager: DisposalManager;

  beforeEach(() => {
    manager = new DisposalManager();
  });

  it('registers, looks up and disposes resources', () => {
    const r = resource();
    const id = manager.register(r);
    expect(manager.has(id)).toBe(true);
    expect(manager.get(id)).toBe(r);
    expect(manager.dispose(id)).toBe(true);
    expect(r.disposed).toBe(true);
    expect(manager.has(id)).toBe(false);
    expect(manager.dispose(id)).toBe(false);
    expect(manager.dispose('missing')).toBe(false);
  });

  it('disposes children before their parent', () => {
    const order: string[] = [];
    const parent = manager.register(resource(() => order.push('parent')));
    const child = manager.register(
      resource(() => order.push('child')),
      parent
    );
    manager.register(
      resource(() => order.push('grandchild')),
      child
    );
    expect(manager.getChildren(parent)).toEqual([child]);
    manager.dispose(parent);
    expect(order).toEqual(['grandchild', 'child', 'parent']);
    expect(manager.getChildren(parent)).toEqual([]);
  });

  // Regression: disposing a child left it in its parent's children.
  it('removes a disposed child from its parent', () => {
    const parent = manager.register(resource());
    const child = manager.register(resource(), parent);
    const sibling = manager.register(resource(), parent);
    manager.dispose(child);
    expect(manager.getChildren(parent)).toEqual([sibling]);
  });

  it('ignores errors thrown while disposing', () => {
    const id = manager.register({
      disposed: false,
      dispose() {
        throw new Error('boom');
      },
    });
    expect(manager.dispose(id)).toBe(true);
    expect(manager.has(id)).toBe(false);
  });

  it('unregister() forgets a resource and disposes its children', () => {
    const r = resource();
    const parent = manager.register(r);
    const child = resource();
    const childId = manager.register(child, parent);
    const other = manager.register(resource(), parent);
    manager.unregister(other);
    expect(manager.getChildren(parent)).toEqual([childId]);
    manager.unregister(parent);
    expect(manager.has(parent)).toBe(false);
    expect(r.disposed).toBe(false);
    expect(child.disposed).toBe(true);
    expect(manager.has(childId)).toBe(false);
  });

  it('disposeAll() disposes every root and its tree', () => {
    const a = resource();
    const b = resource();
    const c = resource();
    const rootA = manager.register(a);
    manager.register(b, rootA);
    manager.register(c);
    manager.disposeAll();
    expect([a.disposed, b.disposed, c.disposed]).toEqual([true, true, true]);
  });

  it('clear() forgets everything without disposing', () => {
    const r = resource();
    const id = manager.register(r);
    manager.clear();
    expect(manager.has(id)).toBe(false);
    expect(r.disposed).toBe(false);
    expect(manager.register(resource())).toBe('disposable-1');
  });

  // Regression: a garbage-collection finalizer of a resource dropped by clear()
  // removed the new resource that reused its ID and disposed its children.
  it('does not let collected resources affect resources registered later', async () => {
    v8.setFlagsFromString('--expose-gc');
    const gc = vm.runInNewContext('gc') as () => void;
    (() => {
      manager.register(resource());
    })();
    manager.clear();
    const parent = manager.register(resource());
    const child = resource();
    manager.register(child, parent);
    for (let i = 0; i < 10; i++) {
      gc();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    expect(manager.has(parent)).toBe(true);
    expect(child.disposed).toBe(false);
  });

  it('provides a resettable global manager', () => {
    const global = getDisposalManager();
    expect(getDisposalManager()).toBe(global);
    resetDisposalManager();
    expect(getDisposalManager()).not.toBe(global);
  });
});
