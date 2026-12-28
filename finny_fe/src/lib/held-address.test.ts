import { renderHook } from '@testing-library/react';

import { holdAddress, letAddressGo, useHeldAddress } from './held-address';

describe('useHeldAddress', () => {
  const heardFirst = vi.fn();
  const heardAfter = vi.fn();
  const move = (): void => {
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  afterEach(() => {
    letAddressGo();
    window.removeEventListener('popstate', heardFirst);
    window.removeEventListener('popstate', heardAfter);
    vi.clearAllMocks();
  });

  it('keeps a move from who listens after it only while the address is held', () => {
    window.addEventListener('popstate', heardFirst);
    renderHook(useHeldAddress);
    window.addEventListener('popstate', heardAfter);

    move();
    expect(heardAfter).toHaveBeenCalledTimes(1);

    holdAddress();
    move();
    expect(heardAfter).toHaveBeenCalledTimes(1);

    letAddressGo();
    move();
    expect(heardAfter).toHaveBeenCalledTimes(2);
    expect(heardFirst).toHaveBeenCalledTimes(3);
  });
});
