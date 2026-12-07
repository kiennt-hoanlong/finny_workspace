import { act } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

import type { create as TCreate, createStore as TCreateStore, StateCreator } from 'zustand';

// Official Zustand testing pattern: every store created in a test is reset after each test.
export * from 'zustand';

const { create: actualCreate, createStore: actualCreateStore } = await vi.importActual<{
  create: typeof TCreate;
  createStore: typeof TCreateStore;
}>('zustand');

export const storeResetFns = new Set<() => void>();

const createUncurried = <T>(stateCreator: StateCreator<T>) => {
  const store = actualCreate(stateCreator);
  const initialState = store.getInitialState();
  storeResetFns.add(() => store.setState(initialState, true));
  return store;
};

export const create = (<T>(stateCreator: StateCreator<T>) =>
  typeof stateCreator === 'function'
    ? createUncurried(stateCreator)
    : createUncurried) as typeof TCreate;

const createStoreUncurried = <T>(stateCreator: StateCreator<T>) => {
  const store = actualCreateStore(stateCreator);
  const initialState = store.getInitialState();
  storeResetFns.add(() => store.setState(initialState, true));
  return store;
};

export const createStore = (<T>(stateCreator: StateCreator<T>) =>
  typeof stateCreator === 'function'
    ? createStoreUncurried(stateCreator)
    : createStoreUncurried) as typeof TCreateStore;

afterEach(() => {
  act(() => {
    storeResetFns.forEach((resetFn) => resetFn());
  });
});
