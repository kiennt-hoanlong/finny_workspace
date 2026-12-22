import { onlineManager } from '@tanstack/react-query';

import { makeQueryClient } from './query-client';

describe('makeQueryClient', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('runs a write at once while the browser is offline, so it fails now and is never sent later', async () => {
    onlineManager.setOnline(false);
    const send = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    const client = makeQueryClient();
    const mutation = client.getMutationCache().build(client, { mutationFn: send });

    await expect(mutation.execute(undefined)).rejects.toThrow('Failed to fetch');
    expect(send).toHaveBeenCalledTimes(1);
    expect(mutation.state.isPaused).toBe(false);
  });
});
