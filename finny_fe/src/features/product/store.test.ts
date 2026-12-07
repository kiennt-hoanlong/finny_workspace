import { act } from '@testing-library/react';

import { useProductUiStore } from './store';

describe('useProductUiStore', () => {
  it('defaults to grid view', () => {
    expect(useProductUiStore.getState().viewMode).toBe('grid');
  });

  it('switches view mode', () => {
    act(() => useProductUiStore.getState().setViewMode('list'));
    expect(useProductUiStore.getState().viewMode).toBe('list');
  });

  it('is reset between tests by the zustand mock', () => {
    expect(useProductUiStore.getState().viewMode).toBe('grid');
  });
});
