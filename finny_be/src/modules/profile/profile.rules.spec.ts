import { ESessionDevice } from '@finny/shared';
import { normalizePhone, readDevice } from './profile.rules';

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';

describe('readDevice', () => {
  it.each([
    [
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Chrome/131.0.0.0 Safari/537.36`,
      ESessionDevice.Computer,
      'Chrome',
    ],
    [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0`,
      ESessionDevice.Computer,
      'Edge',
    ],
    [
      'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
      ESessionDevice.Computer,
      'Firefox',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      ESessionDevice.Phone,
      'Safari',
    ],
    [
      `Mozilla/5.0 (Linux; Android 14; Pixel 8) ${WEBKIT} Chrome/131.0.0.0 Mobile Safari/537.36`,
      ESessionDevice.Phone,
      'Chrome',
    ],
    [
      `Mozilla/5.0 (Linux; Android 14; SM-X710) ${WEBKIT} Chrome/131.0.0.0 Safari/537.36`,
      ESessionDevice.Tablet,
      'Chrome',
    ],
    [
      'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1',
      ESessionDevice.Tablet,
      'Chrome',
    ],
    ['curl/8.7.1', ESessionDevice.Computer, null],
    [null, ESessionDevice.Computer, null],
  ])('reads %s', (userAgent, device, browser) => {
    expect(readDevice(userAgent)).toEqual({ device, browser });
  });
});

describe('normalizePhone', () => {
  it.each([
    [' 0912 345 678 ', '0912 345 678'],
    ['', null],
    ['   ', null],
    [null, null],
  ])('stores %p as %p', (typed, stored) => {
    expect(normalizePhone(typed)).toBe(stored);
  });
});
