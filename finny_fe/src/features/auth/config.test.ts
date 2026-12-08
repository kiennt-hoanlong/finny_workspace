import { getSafeRedirectPath } from './config';

describe('getSafeRedirectPath', () => {
  it.each(['/products/new', '/products?q=1'])('keeps the relative path %s', (path) => {
    expect(getSafeRedirectPath(path, '/fallback')).toBe(path);
  });

  it.each(['https://evil.com', '//evil.com', '/\\evil.com', 'products', null, 42])(
    'falls back for unsafe value %p',
    (value) => {
      expect(getSafeRedirectPath(value, '/fallback')).toBe('/fallback');
    },
  );
});
