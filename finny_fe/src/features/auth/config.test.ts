import { hoanLongFixture } from '@/test-utils';

import {
  getLandingPath,
  getSafeRedirectPath,
  isKeptToProfile,
  isOpenWithoutCompany,
} from './config';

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

describe('isOpenWithoutCompany', () => {
  it.each(['/profile', '/change-password', '/Profile', '/profile/', '/CHANGE-PASSWORD'])(
    'opens %s, matched as the router matches it (E94)',
    (pathname) => {
      expect(isOpenWithoutCompany(pathname)).toBe(true);
    },
  );

  it.each([
    '/',
    '/system/users',
    '/System/Users',
    '/approvals',
    '/khong-co-trang',
    '/profile/edit',
    '/profiles',
    '/system/profile',
  ])('closes %s (E95)', (pathname) => {
    expect(isOpenWithoutCompany(pathname)).toBe(false);
  });
});

describe('isKeptToProfile', () => {
  it.each([
    ['someone working at a company', { activeCompany: hoanLongFixture, hasResigned: false }, false],
    [
      'someone whose company is inactive (R66)',
      { activeCompany: { ...hoanLongFixture, isActive: false }, hasResigned: false },
      false,
    ],
    ['someone without a role anywhere', { activeCompany: null, hasResigned: false }, true],
    ['someone who resigned everywhere', { activeCompany: null, hasResigned: true }, true],
  ])('answers for %s', (_who, user, isKept) => {
    expect(isKeptToProfile(user)).toBe(isKept);
  });
});
