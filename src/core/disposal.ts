/**
 * @fileoverview Disposal management for reactive resources
 * @module @oxog/pulse/core/disposal
 */

import type { Disposable } from '../types';

/**
 * Manages disposal of reactive resources.
 * Supports parent-child hierarchies for grouped cleanup.
 */
export class DisposalManager {
  private registry = new FinalizationRegistry<string>((id) => {
    this.cleanupById(id);
  });

  private resources = new Map<string, Disposable>();
  private children = new Map<string, Set<string>>();
  private parents = new Map<string, string>();
  private idCounter = 0;

  /**
   * Register a disposable resource.
   *
   * @param disposable - Resource to register
   * @param parent - Optional parent ID for hierarchy
   * @returns Unique ID for the resource
   */
  register(disposable: Disposable, parent?: string): string {
    const id = `disposable-${++this.idCounter}`;
    this.resources.set(id, disposable);

    this.registry.register(disposable, id);

    if (parent) {
      this.parents.set(id, parent);
      if (!this.children.has(parent)) {
        this.children.set(parent, new Set());
      }
      this.children.get(parent)!.add(id);
    }

    return id;
  }

  /**
   * Unregister a resource (typically called after manual dispose).
   *
   * @param id - Resource ID
   */
  unregister(id: string): void {
    this.resources.delete(id);
    this.registry.unregister?.({} as object);

    const parent = this.parents.get(id);
    if (parent) {
      this.children.get(parent)?.delete(id);
      this.parents.delete(id);
    }

    const children = this.children.get(id);
    if (children) {
      for (const childId of children) {
        this.dispose(childId);
      }
      this.children.delete(id);
    }
  }

  /**
   * Dispose a resource by ID.
   *
   * @param id - Resource ID
   * @returns True if resource was found and disposed
   */
  dispose(id: string): boolean {
    const resource = this.resources.get(id);
    if (!resource) {
      return false;
    }

    const children = this.children.get(id);
    if (children) {
      for (const childId of children) {
        this.dispose(childId);
      }
    }

    try {
      resource.dispose();
    } catch {
      // Ignore disposal errors
    }

    this.resources.delete(id);
    this.children.delete(id);
    this.parents.delete(id);

    return true;
  }

  /**
   * Dispose all registered resources.
   */
  disposeAll(): void {
    const rootIds = [...this.resources.keys()].filter((id) => !this.parents.has(id));

    for (const id of rootIds) {
      this.dispose(id);
    }
  }

  /**
   * Check if a resource is registered.
   *
   * @param id - Resource ID
   * @returns True if resource exists
   */
  has(id: string): boolean {
    return this.resources.has(id);
  }

  /**
   * Get a registered resource.
   *
   * @typeParam T - Resource type
   * @param id - Resource ID
   * @returns Resource or undefined
   */
  get<T extends Disposable>(id: string): T | undefined {
    return this.resources.get(id) as T | undefined;
  }

  /**
   * Get children of a resource.
   *
   * @param id - Parent resource ID
   * @returns Array of child IDs
   */
  getChildren(id: string): string[] {
    return [...(this.children.get(id) ?? [])];
  }

  /**
   * Clear all registrations without disposing.
   */
  clear(): void {
    this.resources.clear();
    this.children.clear();
    this.parents.clear();
    this.idCounter = 0;
  }

  private cleanupById(id: string): void {
    this.resources.delete(id);

    const children = this.children.get(id);
    if (children) {
      for (const childId of children) {
        const child = this.resources.get(childId);
        if (child && !child.disposed) {
          child.dispose();
        }
      }
      this.children.delete(id);
    }

    this.parents.delete(id);
  }
}

let globalDisposalManager: DisposalManager | null = null;

/**
 * Get the global disposal manager instance.
 *
 * @returns Global DisposalManager
 */
export function getDisposalManager(): DisposalManager {
  if (!globalDisposalManager) {
    globalDisposalManager = new DisposalManager();
  }
  return globalDisposalManager;
}

/**
 * Reset the global disposal manager (for testing).
 */
export function resetDisposalManager(): void {
  globalDisposalManager = null;
}
