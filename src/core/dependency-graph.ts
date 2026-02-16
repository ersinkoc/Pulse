/**
 * @fileoverview Reactive dependency graph for tracking signal/effect relationships
 * @module @oxog/pulse/core/dependency-graph
 */

import type { ReactiveNode, SignalNode, ComputedNode } from '../types';

/**
 * Dependency graph for tracking reactive relationships.
 * Uses WeakRef for memory-efficient tracking.
 */
export class DependencyGraph {
  private dependencies = new Map<symbol, Set<symbol>>();
  private dependents = new Map<symbol, Set<symbol>>();
  private nodeMap = new Map<symbol, ReactiveNode>();

  /**
   * Register a node in the graph.
   *
   * @param node - Node to register
   */
  register(node: ReactiveNode): void {
    this.nodeMap.set(node.id, node);
  }

  /**
   * Unregister a node from the graph.
   *
   * @param node - Node to unregister
   */
  unregister(node: ReactiveNode): void {
    this.nodeMap.delete(node.id);
    this.dependencies.delete(node.id);
    this.dependents.delete(node.id);

    for (const deps of this.dependencies.values()) {
      deps.delete(node.id);
    }

    for (const deps of this.dependents.values()) {
      deps.delete(node.id);
    }
  }

  /**
   * Track a dependency relationship.
   * Records that `dependent` depends on `source`.
   *
   * @param source - The source node being depended on
   * @param dependent - The node that depends on source
   */
  track(source: ReactiveNode, dependent: ReactiveNode): void {
    if (!this.dependencies.has(dependent.id)) {
      this.dependencies.set(dependent.id, new Set());
    }
    this.dependencies.get(dependent.id)!.add(source.id);

    if (!this.dependents.has(source.id)) {
      this.dependents.set(source.id, new Set());
    }
    this.dependents.get(source.id)!.add(dependent.id);
  }

  /**
   * Untrack a dependency relationship.
   *
   * @param source - The source node
   * @param dependent - The dependent node
   */
  untrack(source: ReactiveNode, dependent: ReactiveNode): void {
    this.dependencies.get(dependent.id)?.delete(source.id);
    this.dependents.get(source.id)?.delete(dependent.id);
  }

  /**
   * Get all dependencies of a node.
   *
   * @param node - Node to get dependencies for
   * @returns Set of dependency node IDs
   */
  getDependencies(node: ReactiveNode): Set<symbol> {
    return new Set(this.dependencies.get(node.id) ?? []);
  }

  /**
   * Get all dependents of a node.
   *
   * @param node - Node to get dependents for
   * @returns Set of dependent node IDs
   */
  getDependents(node: ReactiveNode): Set<symbol> {
    return new Set(this.dependents.get(node.id) ?? []);
  }

  /**
   * Get the actual node objects for a set of IDs.
   *
   * @param ids - Set of node IDs
   * @returns Array of nodes (excluding disposed)
   */
  getNodes(ids: Set<symbol>): ReactiveNode[] {
    const nodes: ReactiveNode[] = [];
    for (const id of ids) {
      const node = this.nodeMap.get(id);
      if (node && !node.disposed) {
        nodes.push(node);
      }
    }
    return nodes;
  }

  /**
   * Check if adding a dependency would create a cycle.
   *
   * @param source - Potential source node
   * @param dependent - Potential dependent node
   * @returns True if would create cycle
   */
  wouldCreateCycle(source: ReactiveNode, dependent: ReactiveNode): boolean {
    return this.hasPath(dependent.id, source.id, new Set());
  }

  /**
   * Detect if there's a cycle in the graph starting from a node.
   *
   * @param node - Node to start detection from
   * @returns True if cycle detected
   */
  detectCycle(node: ReactiveNode): boolean {
    const visited = new Set<symbol>();
    const path = new Set<symbol>();
    return this.detectCycleDFS(node.id, visited, path);
  }

  /**
   * Get all nodes in the dependency chain from source to dependent.
   *
   * @param source - Source node
   * @returns Array of node names forming the chain
   */
  getDependencyChain(source: ReactiveNode): string[] {
    const chain: string[] = [];
    const visited = new Set<symbol>();
    this.collectChain(source.id, chain, visited);
    return chain;
  }

  /**
   * Mark all dependents of a node as dirty.
   * Used when a signal changes to propagate updates.
   *
   * @param node - Node that changed
   * @returns Set of nodes that were marked dirty
   */
  markDirty(node: ReactiveNode): Set<symbol> {
    const marked = new Set<symbol>();
    this.markDirtyDFS(node.id, marked);
    return marked;
  }

  /**
   * Clear all dependencies for a node.
   *
   * @param node - Node to clear dependencies for
   */
  clearDependencies(node: ReactiveNode): void {
    const deps = this.dependencies.get(node.id);
    if (deps) {
      for (const depId of deps) {
        this.dependents.get(depId)?.delete(node.id);
      }
      deps.clear();
    }
  }

  /**
   * Get a snapshot of the graph for debugging.
   *
   * @returns Object with nodes and edges
   */
  getSnapshot(): { nodes: string[]; edges: [string, string][] } {
    const nodes: string[] = [];
    const edges: [string, string][] = [];

    for (const [id, node] of this.nodeMap) {
      const name = (node as SignalNode).name ?? `signal-${String(id).slice(0, 8)}`;
      nodes.push(name);

      const deps = this.dependencies.get(id);
      if (deps) {
        for (const depId of deps) {
          const depNode = this.nodeMap.get(depId);
          if (depNode) {
            const depName = (depNode as SignalNode).name ?? `signal-${String(depId).slice(0, 8)}`;
            edges.push([depName, name]);
          }
        }
      }
    }

    return { nodes, edges };
  }

  private hasPath(from: symbol, to: symbol, visited: Set<symbol>): boolean {
    if (from === to) {
      return true;
    }

    if (visited.has(from)) {
      return false;
    }

    visited.add(from);

    const deps = this.dependencies.get(from);
    if (deps) {
      for (const depId of deps) {
        if (this.hasPath(depId, to, visited)) {
          return true;
        }
      }
    }

    return false;
  }

  private detectCycleDFS(
    nodeId: symbol,
    visited: Set<symbol>,
    path: Set<symbol>
  ): boolean {
    if (path.has(nodeId)) {
      return true;
    }

    if (visited.has(nodeId)) {
      return false;
    }

    visited.add(nodeId);
    path.add(nodeId);

    const deps = this.dependencies.get(nodeId);
    if (deps) {
      for (const depId of deps) {
        if (this.detectCycleDFS(depId, visited, path)) {
          return true;
        }
      }
    }

    path.delete(nodeId);
    return false;
  }

  private collectChain(nodeId: symbol, chain: string[], visited: Set<symbol>): void {
    if (visited.has(nodeId)) {
      return;
    }

    visited.add(nodeId);

    const node = this.nodeMap.get(nodeId);
    if (node) {
      const name = (node as SignalNode).name ?? `signal-${String(nodeId).slice(0, 8)}`;
      chain.push(name);
    }

    const deps = this.dependencies.get(nodeId);
    if (deps) {
      for (const depId of deps) {
        this.collectChain(depId, chain, visited);
      }
    }
  }

  private markDirtyDFS(nodeId: symbol, marked: Set<symbol>): void {
    const dependents = this.dependents.get(nodeId);
    if (!dependents) {
      return;
    }

    for (const depId of dependents) {
      if (marked.has(depId)) {
        continue;
      }

      const node = this.nodeMap.get(depId);
      if (node && !node.disposed) {
        if ('dirty' in node) {
          (node as ComputedNode).dirty = true;
        }
        marked.add(depId);
        this.markDirtyDFS(depId, marked);
      }
    }
  }
}

let globalGraph: DependencyGraph | null = null;

/**
 * Get the global dependency graph instance.
 *
 * @returns Global DependencyGraph
 */
export function getDependencyGraph(): DependencyGraph {
  if (!globalGraph) {
    globalGraph = new DependencyGraph();
  }
  return globalGraph;
}

/**
 * Reset the global dependency graph (for testing).
 */
export function resetDependencyGraph(): void {
  globalGraph = null;
}
