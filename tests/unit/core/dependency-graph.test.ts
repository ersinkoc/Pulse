import { describe, it, expect, beforeEach } from 'vitest';
import { type DependencyGraph, getDependencyGraph, resetDependencyGraph } from '../../../src/core/dependency-graph';
import type { SignalNode, ComputedNode, EffectNode } from '../../../src/types';

describe('DependencyGraph', () => {
  let graph: DependencyGraph;

  const createSignalNode = (name?: string): SignalNode => ({
    id: Symbol(name || 'signal'),
    name,
    value: 0,
    equals: () => false,
    disposed: false,
  });

  const createComputedNode = (name?: string): ComputedNode => ({
    id: Symbol(name || 'computed'),
    name,
    fn: () => 0,
    value: 0,
    dirty: true,
    disposed: false,
  });

  const _createEffectNode = (): EffectNode => ({
    id: Symbol('effect'),
    fn: () => {},
    cleanup: null,
    disposed: false,
  });

  beforeEach(() => {
    resetDependencyGraph();
    graph = getDependencyGraph();
  });

  describe('register and unregister', () => {
    it('should register nodes', () => {
      const node = createSignalNode();
      graph.register(node);
      expect(graph.getDependents(node).size).toBe(0);
    });

    it('should unregister nodes', () => {
      const node = createSignalNode();
      graph.register(node);
      graph.unregister(node);
      expect(graph.getDependents(node).size).toBe(0);
    });

    it('should clean up edges on unregister', () => {
      const source = createSignalNode('source');
      const dependent = createComputedNode('dependent');
      graph.register(source);
      graph.register(dependent);
      graph.track(source, dependent);
      graph.unregister(source);
      expect(graph.getDependencies(dependent).size).toBe(0);
    });
  });

  describe('track and untrack', () => {
    it('should track dependencies', () => {
      const source = createSignalNode();
      const dependent = createComputedNode();
      graph.register(source);
      graph.register(dependent);
      graph.track(source, dependent);
      expect(graph.getDependencies(dependent)).toContain(source.id);
      expect(graph.getDependents(source)).toContain(dependent.id);
    });

    it('should untrack dependencies', () => {
      const source = createSignalNode();
      const dependent = createComputedNode();
      graph.register(source);
      graph.register(dependent);
      graph.track(source, dependent);
      graph.untrack(source, dependent);
      expect(graph.getDependencies(dependent).size).toBe(0);
    });
  });

  describe('getDependencies and getDependents', () => {
    it('should return empty set for untracked nodes', () => {
      const node = createSignalNode();
      expect(graph.getDependencies(node).size).toBe(0);
      expect(graph.getDependents(node).size).toBe(0);
    });
  });

  describe('getNodes', () => {
    it('should return nodes for ids', () => {
      const node = createSignalNode();
      graph.register(node);
      const nodes = graph.getNodes(new Set([node.id]));
      expect(nodes).toHaveLength(1);
      expect(nodes[0]).toBe(node);
    });

    it('should exclude disposed nodes', () => {
      const node = createSignalNode();
      graph.register(node);
      node.disposed = true;
      const nodes = graph.getNodes(new Set([node.id]));
      expect(nodes).toHaveLength(0);
    });
  });

  describe('wouldCreateCycle', () => {
    it('should detect potential cycles', () => {
      const a = createSignalNode('a');
      const b = createComputedNode('b');
      graph.register(a);
      graph.register(b);
      graph.track(a, b);
      expect(graph.wouldCreateCycle(a, b)).toBe(true);
    });

    it('should return false for no cycle', () => {
      const a = createSignalNode('a');
      const b = createComputedNode('b');
      graph.register(a);
      graph.register(b);
      expect(graph.wouldCreateCycle(a, b)).toBe(false);
    });

    it('should return true when from equals to (self-cycle)', () => {
      const a = createSignalNode('a');
      graph.register(a);
      // Self-cycle check: a -> a would create a cycle
      expect(graph.wouldCreateCycle(a, a)).toBe(true);
    });

    it('should handle visited nodes in hasPath', () => {
      const a = createSignalNode('a');
      const b = createComputedNode('b');
      const c = createComputedNode('c');
      const d = createComputedNode('d');
      
      graph.register(a);
      graph.register(b);
      graph.register(c);
      graph.register(d);
      
      graph.track(a, b);
      graph.track(a, c);
      graph.track(b, d);
      graph.track(c, d);
      
      expect(graph.wouldCreateCycle(b, c)).toBe(false);
    });
  });

  describe('detectCycle', () => {
    it('should detect cycles', () => {
      const a = createSignalNode('a');
      const b = createComputedNode('b');
      graph.register(a);
      graph.register(b);
      graph.track(a, b);
      expect(graph.detectCycle(b)).toBe(false);
    });

    it('should handle diamond dependencies without cycle', () => {
      const source = createSignalNode('source');
      const a = createComputedNode('a');
      const b = createComputedNode('b');
      const c = createComputedNode('c');
      
      graph.register(source);
      graph.register(a);
      graph.register(b);
      graph.register(c);
      
      graph.track(source, a);
      graph.track(source, b);
      graph.track(a, c);
      graph.track(b, c);
      
      expect(graph.detectCycle(source)).toBe(false);
      expect(graph.detectCycle(c)).toBe(false);
    });

    it('should detect actual cycle', () => {
      const a = createComputedNode('a');
      const b = createComputedNode('b');
      const c = createComputedNode('c');
      
      graph.register(a);
      graph.register(b);
      graph.register(c);
      
      graph.track(a, b);
      graph.track(b, c);
      graph.track(c, a);
      
      expect(graph.detectCycle(a)).toBe(true);
    });

    it('should handle already visited nodes', () => {
      const source = createSignalNode('source');
      const a = createComputedNode('a');
      const b = createComputedNode('b');
      
      graph.register(source);
      graph.register(a);
      graph.register(b);
      
      graph.track(source, a);
      graph.track(source, b);
      graph.track(a, b);
      
      // Diamond pattern - b is visited twice but no cycle
      expect(graph.detectCycle(source)).toBe(false);
    });
  });

  describe('getDependencyChain', () => {
    it('should return dependency chain', () => {
      const source = createSignalNode('source');
      graph.register(source);
      const chain = graph.getDependencyChain(source);
      expect(chain).toContain('source');
    });

    it('should include dependencies in chain', () => {
      const a = createSignalNode('a');
      const b = createComputedNode('b');
      graph.register(a);
      graph.register(b);
      graph.track(a, b);
      const chain = graph.getDependencyChain(b);
      expect(chain).toContain('a');
      expect(chain).toContain('b');
    });

    it('should handle circular dependencies in chain', () => {
      const a = createSignalNode('a');
      const b = createComputedNode('b');
      graph.register(a);
      graph.register(b);
      graph.track(a, b);
      graph.track(b, a);
      const chain = graph.getDependencyChain(a);
      expect(chain.length).toBeGreaterThan(0);
    });
  });

  describe('markDirty', () => {
    it('should mark dependents as dirty', () => {
      const source = createSignalNode();
      const computed = createComputedNode();
      graph.register(source);
      graph.register(computed);
      graph.track(source, computed);
      graph.markDirty(source);
      expect(computed.dirty).toBe(true);
    });

    it('should return set of marked nodes', () => {
      const source = createSignalNode();
      const computed = createComputedNode();
      graph.register(source);
      graph.register(computed);
      graph.track(source, computed);
      const marked = graph.markDirty(source);
      expect(marked).toContain(computed.id);
    });

    it('should handle diamond dependencies', () => {
      const source = createSignalNode('source');
      const a = createComputedNode('a');
      const b = createComputedNode('b');
      const c = createComputedNode('c');
      
      graph.register(source);
      graph.register(a);
      graph.register(b);
      graph.register(c);
      
      graph.track(source, a);
      graph.track(source, b);
      graph.track(a, c);
      graph.track(b, c);
      
      graph.markDirty(source);
      
      expect(a.dirty).toBe(true);
      expect(b.dirty).toBe(true);
      expect(c.dirty).toBe(true);
    });
  });

  describe('clearDependencies', () => {
    it('should clear all dependencies for a node', () => {
      const a = createSignalNode('a');
      const b = createSignalNode('b');
      const dependent = createComputedNode();
      graph.register(a);
      graph.register(b);
      graph.register(dependent);
      graph.track(a, dependent);
      graph.track(b, dependent);
      graph.clearDependencies(dependent);
      expect(graph.getDependencies(dependent).size).toBe(0);
    });
  });

  describe('getSnapshot', () => {
    it('should return graph snapshot', () => {
      const source = createSignalNode('source');
      const dependent = createComputedNode('dependent');
      graph.register(source);
      graph.register(dependent);
      graph.track(source, dependent);
      const snapshot = graph.getSnapshot();
      expect(snapshot.nodes.length).toBeGreaterThan(0);
      expect(snapshot.edges.length).toBeGreaterThan(0);
    });

    it('names unnamed nodes after their id', () => {
      const source = createSignalNode();
      const dependent = createComputedNode();
      graph.register(source);
      graph.register(dependent);
      graph.track(source, dependent);
      const snapshot = graph.getSnapshot();
      expect(snapshot.nodes).toEqual(['signal-Symbol(s', 'signal-Symbol(c']);
      expect(snapshot.edges).toEqual([['signal-Symbol(s', 'signal-Symbol(c']]);
    });
  });
});
