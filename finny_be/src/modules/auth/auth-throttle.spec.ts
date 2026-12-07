import { authThrottleLimit } from './auth-throttle';

describe('authThrottleLimit', () => {
  const original = process.env.AUTH_THROTTLE_LIMIT;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.AUTH_THROTTLE_LIMIT;
    } else {
      process.env.AUTH_THROTTLE_LIMIT = original;
    }
  });

  it('uses a value that was set after this file was imported', () => {
    process.env.AUTH_THROTTLE_LIMIT = '3';
    expect(authThrottleLimit()).toBe(3);
  });

  it('falls back to the default of the env schema', () => {
    delete process.env.AUTH_THROTTLE_LIMIT;
    expect(authThrottleLimit()).toBe(10);
  });
});
