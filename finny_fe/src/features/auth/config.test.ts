import { hoanLongFixture } from '@/test-utils';

import { getLandingPath, getSafeRedirectPath } from './config';

describe('getSafeRedirectPath', () => {
  it.each(['/catalogs/partners/new', '/catalogs/partners?q=1'])(
    'keeps the relative path %s',
    (path) => {
      expect(getSafeRedirectPath(path, '/fallback')).toBe(path);
    },
  );

  it.each(['https://evil.com', '//evil.com', '/\\evil.com', 'catalogs/partners', null, 42])(
    'falls back for unsafe value %p',
    (value) => {
      expect(getSafeRedirectPath(value, '/fallback')).toBe('/fallback');
    },
  );
});

describe('getLandingPath', () => {
  const working = { mustChangePassword: false, hasResigned: false, activeCompany: hoanLongFixture };

  it.each([
    ['the page asked for', working, '/catalogs/partners'],
    [
      'the change of a temporary password',
      { ...working, mustChangePassword: true },
      '/change-password',
    ],
    ['the profile without a company', { ...working, activeCompany: null }, '/profile'],
    ['the profile after resigning (E74)', { ...working, hasResigned: true }, '/profile'],
    [
      'the profile after resigning, on a temporary password too (E67)',
      { mustChangePassword: true, hasResigned: true, activeCompany: null },
      '/profile',
    ],
  ])('opens %s', (_what, user, path) => {
    expect(getLandingPath(user, '/catalogs/partners', '/')).toBe(path);
  });
});
