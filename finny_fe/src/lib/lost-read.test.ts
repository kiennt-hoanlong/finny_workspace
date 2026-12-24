import { ApiError } from './api-error';
import { isReadLost } from './lost-read';
import { NetworkError } from './network-error';

describe('isReadLost', () => {
  it.each([
    ['held back while offline', 'pending', 'paused', null, true],
    ['on its way', 'pending', 'fetching', null, false],
    ['not asked for', 'pending', 'idle', null, false],
    ['that got no answer', 'error', 'idle', new NetworkError(), true],
    ['refused', 'error', 'idle', new ApiError(500, 'x'), false],
    ['that came', 'success', 'paused', null, false],
  ] as const)('a read %s', (_case, status, fetchStatus, error, isLost) => {
    expect(isReadLost({ status, fetchStatus, error })).toBe(isLost);
  });
});
