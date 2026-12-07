import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { TProductViewMode } from './types';

interface IProductUiState {
  viewMode: TProductViewMode;
  setViewMode: (viewMode: TProductViewMode) => void;
}

/** UI-only state. Server data lives in TanStack Query, never here. */
export const useProductUiStore = create<IProductUiState>()(
  persist(
    (set) => ({
      viewMode: 'grid',
      setViewMode: (viewMode) => set({ viewMode }),
    }),
    { name: 'product-ui', skipHydration: true },
  ),
);
