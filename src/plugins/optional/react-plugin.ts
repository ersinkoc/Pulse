/**
 * @fileoverview React plugin - hooks for signal binding
 * @module @oxog/pulse/react
 */

import type { Signal, Computed, Stream, PulsePlugin } from '../../types';

type UseState<T> = [T, (value: T | ((prev: T) => T)) => void];
type UseEffect = (effect: () => void | (() => void), deps?: unknown[]) => void;

interface ReactAPI {
  useState: <T>(initial: T | (() => T)) => UseState<T>;
  useEffect: UseEffect;
  useRef: <T>(initial: T) => { current: T };
  useCallback: <T extends (...args: unknown[]) => unknown>(fn: T, deps: unknown[]) => T;
}

let React: ReactAPI | null = null;

function getReactHooks(): ReactAPI {
  if (!React) {
    try {
      const react = require('react');
      React = {
        useState: react.useState,
        useEffect: react.useEffect,
        useRef: react.useRef,
        useCallback: react.useCallback,
      };
    } catch {
      throw new Error('React is required for @oxog/pulse/react. Install react package.');
    }
  }
  return React;
}

export function useSignal<T>(sig: Signal<T>): T {
  const { useState, useEffect } = getReactHooks();
  const [value, setValue] = useState<T>(() => sig.get());

  useEffect(() => {
    return sig.subscribe((newValue) => {
      setValue(newValue);
    });
  }, [sig]);

  return value;
}

export function useComputed<T>(comp: Computed<T>): T {
  const { useState, useEffect } = getReactHooks();
  const [value, setValue] = useState<T>(() => comp.get());

  useEffect(() => {
    return comp.subscribe((newValue) => {
      setValue(newValue);
    });
  }, [comp]);

  return value;
}

export function useStream<T>(str: Stream<T>, initialValue: T): T {
  const { useState, useEffect } = getReactHooks();
  const [value, setValue] = useState<T>(initialValue);

  useEffect(() => {
    return str.subscribe((newValue) => {
      setValue(newValue);
    });
  }, [str]);

  return value;
}

export function useLocalSignal<T>(factory: () => Signal<T>): Signal<T> {
  const { useRef, useEffect } = getReactHooks();
  const ref = useRef<Signal<T> | null>(null);

  if (!ref.current) {
    ref.current = factory();
  }

  useEffect(() => {
    return () => {
      ref.current?.dispose();
    };
  }, []);

  return ref.current;
}

export const ReactPlugin: PulsePlugin = {
  name: 'react',
  version: '1.0.0',
  dependencies: ['signal'],

  install(): void {
    // React hooks work independently
  },

  onDestroy(): void {
    React = null;
  },
};
