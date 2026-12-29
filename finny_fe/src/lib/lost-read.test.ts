import { ApiError } from './api-error';
import { isConnectionLost } from './error-text';
import { getReadError, isReadLost } from './lost-read';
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

describe('getReadError', () => {
  it('is the error of the read, if it has one', () => {
    const refusal = new ApiError(500, 'x');

    expect(getReadError({ status: 'error', fetchStatus: 'idle', error: refusal })).toBe(refusal);
    expect(getReadError({ status: 'error', fetchStatus: 'paused', error: refusal })).toBe(refusal);
  });

  it('is a lost connection for a first read held back while offline', () => {
    const error = getReadError({ status: 'pending', fetchStatus: 'paused', error: null });

    expect(isConnectionLost(error)).toBe(true);
  });

  it.each([
    ['on its way', 'pending', 'fetching'],
    ['that came, held back as it is made again', 'success', 'paused'],
  ] as const)('is nothing for a read %s', (_case, status, fetchStatus) => {
    expect(getReadError({ status, fetchStatus, error: null })).toBeNull();
  });
});
