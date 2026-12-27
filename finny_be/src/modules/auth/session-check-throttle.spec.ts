import { sessionCheckThrottleLimit } from './session-check-throttle';

describe('sessionCheckThrottleLimit', () => {
  const original = process.env.SESSION_CHECK_THROTTLE_LIMIT;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.SESSION_CHECK_THROTTLE_LIMIT;
    } else {
      process.env.SESSION_CHECK_THROTTLE_LIMIT = original;
    }
  });

  it('uses a value that was set after this file was imported', () => {
    process.env.SESSION_CHECK_THROTTLE_LIMIT = '3';
    expect(sessionCheckThrottleLimit()).toBe(3);
  });

  it('allows an address 600 checks a minute by default', () => {
    delete process.env.SESSION_CHECK_THROTTLE_LIMIT;
    expect(sessionCheckThrottleLimit()).toBe(600);
  });
});
