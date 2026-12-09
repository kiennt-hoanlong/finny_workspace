import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';

import { getVisibleNavigation, NAVIGATION_ITEMS } from './navigation';

import type { INavigationItem } from './types';

const MENU: INavigationItem[] = [
  { path: '/', labelKey: 'nav.home' },
  { path: '/partners', labelKey: 'nav.products', module: EAuditModule.Fin03 },
  { path: '/users', labelKey: 'nav.products', module: EAuditModule.Fin01 },
];

const pathsFor = (permissions: string[]): string[] =>
  getVisibleNavigation(MENU, permissions).map(({ path }) => path);

describe('getVisibleNavigation', () => {
  it('follows the permissions held at the working company (H05)', () => {
    const atHoanLong = [composePermissionCode(EAuditModule.Fin03, EPermissionAction.View)];
    const atMindra: string[] = [];
    expect(pathsFor(atHoanLong)).toEqual(['/', '/partners']);
    expect(pathsFor(atMindra)).toEqual(['/']);
    expect(pathsFor(atHoanLong)).toEqual(['/', '/partners']);
  });

  it('does not open a module for a permission other than View', () => {
    const createOnly = [composePermissionCode(EAuditModule.Fin03, EPermissionAction.Create)];
    expect(pathsFor(createOnly)).toEqual(['/']);
  });

  it('keeps the screens that need no permission for a user who holds none', () => {
    expect(getVisibleNavigation(NAVIGATION_ITEMS, []).map(({ path }) => path)).toEqual([
      '/',
      '/products',
    ]);
  });
});
