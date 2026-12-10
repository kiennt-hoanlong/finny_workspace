import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';

import { SIDEBAR_MODULES } from '@/constants';

import { getVisibleModules } from './navigation';

import type { ISidebarModule } from '@/constants';

const [OVERVIEW, CATALOGS, SYSTEM] = ['overview', 'catalogs', 'system'].map((id) =>
  SIDEBAR_MODULES.find((entry) => entry.id === id),
);
const MENU = [OVERVIEW, CATALOGS, SYSTEM].filter(
  (entry): entry is ISidebarModule => entry !== undefined,
);

const view = (module: EAuditModule): string =>
  composePermissionCode(module, EPermissionAction.View);

const idsFor = (permissions: string[], modules: readonly ISidebarModule[] = MENU): string[] =>
  getVisibleModules(modules, permissions).map(({ id }) => id);

describe('getVisibleModules', () => {
  it('follows the permissions held at the working company (H05)', () => {
    const atHoanLong = [view(EAuditModule.Fin03)];
    const atMindra: string[] = [];
    expect(idsFor(atHoanLong)).toEqual(['overview', 'catalogs']);
    expect(idsFor(atMindra)).toEqual(['overview']);
    expect(idsFor(atHoanLong)).toEqual(['overview', 'catalogs']);
  });

  it('does not open a module for a permission other than View', () => {
    const createOnly = [composePermissionCode(EAuditModule.Fin03, EPermissionAction.Create)];
    expect(idsFor(createOnly)).toEqual(['overview']);
  });

  it.each([EAuditModule.Fin01, EAuditModule.Fin01Hr, EAuditModule.Fin21])(
    'opens the system module for View on %s alone',
    (module) => {
      expect(idsFor([view(module)])).toEqual(['overview', 'system']);
    },
  );

  it('keeps the entries that need no permission for a user who holds none', () => {
    const open = SIDEBAR_MODULES.filter(({ id }) => id !== 'catalogs' && id !== 'system');
    expect(idsFor([], SIDEBAR_MODULES)).toEqual(open.map(({ id }) => id));
    expect(open).toHaveLength(SIDEBAR_MODULES.length - 2);
  });

  it('keeps the order of the menu for a user who may open everything', () => {
    const all = [view(EAuditModule.Fin03), view(EAuditModule.Fin21)];
    expect(idsFor(all, SIDEBAR_MODULES)).toEqual(SIDEBAR_MODULES.map(({ id }) => id));
  });
});
