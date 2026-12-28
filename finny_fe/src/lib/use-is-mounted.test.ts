import { StrictMode } from 'react';

import { renderHook } from '@testing-library/react';

import { useIsMounted } from './use-is-mounted';

describe('useIsMounted', () => {
  it('is true until what uses it is gone', () => {
    const { result, unmount } = renderHook(useIsMounted, { wrapper: StrictMode });
    expect(result.current()).toBe(true);
    unmount();
    expect(result.current()).toBe(false);
  });
});
