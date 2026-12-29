import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';

import { ADMIN_TABS, CATALOG_GROUPS, SIDEBAR_MODULES, SYSTEM_SECTIONS } from '@/constants';

import {
  getVisibleAdminTabs,
  getVisibleCatalogGroups,
  getVisibleModules,
  getVisibleSystemSections,
} from './navigation';

import type { ISidebarModule, ISystemSection } from '@/constants';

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

  it.each([EAuditModule.Fin01, EAuditModule.Fin01Hr])(
    'opens the system module for View on %s alone',
    (module) => {
      expect(idsFor([view(module)])).toEqual(['overview', 'system']);
    },
  );

  it('keeps the system module from View on FIN-21 alone: none of its screens exists yet', () => {
    expect(idsFor([view(EAuditModule.Fin21)])).toEqual(['overview']);
  });

  it('keeps the entries that need no permission for a user who holds none', () => {
    const gated = ['ledger', 'catalogs', 'system'];
    const open = SIDEBAR_MODULES.filter(({ id }) => !gated.includes(id));
    expect(idsFor([], SIDEBAR_MODULES)).toEqual(open.map(({ id }) => id));
    expect(open).toHaveLength(SIDEBAR_MODULES.length - gated.length);
  });

  it('opens "Kế toán" for View on FIN-13 alone (FIN-13 mục 2.1)', () => {
    const ledger = SIDEBAR_MODULES.filter(({ id }) => id === 'ledger');
    expect(idsFor([view(EAuditModule.Fin13)], ledger)).toEqual(['ledger']);
    expect(idsFor([view(EAuditModule.Fin02)], ledger)).toEqual([]);
  });

  it('opens the system module to a CEO or a requester without a cell (FIN-21 4.9 bước 4)', () => {
    expect(getVisibleModules(MENU, [], true).map(({ id }) => id)).toEqual(['overview', 'system']);
    expect(getVisibleModules(MENU, [], false).map(({ id }) => id)).toEqual(['overview']);
  });

  it('opens the system module, and no other, to an active director without a cell (US-06 H41, R34)', () => {
    const idsOf = (isActiveDirector: boolean): string[] =>
      getVisibleModules(MENU, [], false, isActiveDirector).map(({ id }) => id);
    expect(idsOf(true)).toEqual(['overview', 'system']);
    expect(idsOf(false)).toEqual(['overview']);
  });

  it('keeps the order of the menu for a user who may open everything', () => {
    const all = [view(EAuditModule.Fin03), view(EAuditModule.Fin13), view(EAuditModule.Fin01)];
    expect(idsFor(all, SIDEBAR_MODULES)).toEqual(SIDEBAR_MODULES.map(({ id }) => id));
  });
});

describe('getVisibleSystemSections', () => {
  const tileIds = (permissions: string[], sections: readonly ISystemSection[] = SYSTEM_SECTIONS) =>
    getVisibleSystemSections(sections, permissions).flatMap(({ tiles }) =>
      tiles.map(({ id }) => id),
    );
  const [ACCESS] = SYSTEM_SECTIONS;
  const USERS = ACCESS?.tiles[0];
  /** A second section, as a later story will add one: a built screen and one still to come. */
  const sectionsWith = (viewModule: EAuditModule): ISystemSection[] =>
    USERS === undefined
      ? []
      : [
          ...SYSTEM_SECTIONS,
          {
            id: 'other',
            titleKey: 'system.section.other',
            tiles: [
              { ...USERS, id: 'built', viewModule, path: '/system/built' },
              { ...USERS, id: 'planned', viewModule, path: undefined },
            ],
          },
        ];

  it('holds only the tiles whose screen exists, FIN-01 ones included', () => {
    expect(
      SYSTEM_SECTIONS.map(({ id, tiles }) => [id, tiles.map((tile) => [tile.id, tile.path])]),
    ).toEqual([
      [
        'access',
        [
          ['users', '/system/users'],
          ['companies', '/system/companies'],
          ['departments', '/system/departments'],
          ['employees', '/system/employees'],
          ['roles', '/system/roles'],
          ['accessReview', '/system/access-review'],
          ['sessions', '/system/sessions'],
        ],
      ],
    ]);
  });

  it('shows a tile only with View on its module (QT-33)', () => {
    expect(tileIds([view(EAuditModule.Fin01)])).toEqual([
      'users',
      'companies',
      'roles',
      'accessReview',
      'sessions',
    ]);
    expect(tileIds([view(EAuditModule.Fin01Hr)])).toEqual(['departments', 'employees']);
    expect(tileIds([view(EAuditModule.Fin21)])).toEqual([]);
    expect(tileIds([composePermissionCode(EAuditModule.Fin01, EPermissionAction.Create)])).toEqual(
      [],
    );
  });

  it('shows the tile of the users alone to an active director without a cell (US-06 H41)', () => {
    const idsOf = (isActiveDirector: boolean): string[] =>
      getVisibleSystemSections(SYSTEM_SECTIONS, [], isActiveDirector).flatMap(({ tiles }) =>
        tiles.map(({ id }) => id),
      );
    expect(idsOf(true)).toEqual(['users']);
    expect(idsOf(false)).toEqual([]);
  });

  it('leaves out a tile without a path and a section without a visible tile', () => {
    const sections = getVisibleSystemSections(sectionsWith(EAuditModule.Fin04), [
      view(EAuditModule.Fin04),
    ]);
    expect(sections.map(({ id, tiles }) => [id, tiles.map((tile) => tile.id)])).toEqual([
      ['other', ['built']],
    ]);
  });
});

describe('getVisibleAdminTabs', () => {
  const tabIds = (permissions: string[]): string[] =>
    getVisibleAdminTabs(ADMIN_TABS, permissions).map(({ id }) => id);

  it('shows the tab of each built screen the user may view (H31)', () => {
    expect(tabIds([view(EAuditModule.Fin01), view(EAuditModule.Fin01Hr)])).toEqual([
      'users',
      'companies',
      'departments',
      'employees',
      'roles',
      'accessReview',
      'sessions',
    ]);
    expect(tabIds([view(EAuditModule.Fin01Hr)])).toEqual(['departments', 'employees']);
    expect(tabIds([composePermissionCode(EAuditModule.Fin01, EPermissionAction.Create)])).toEqual(
      [],
    );
  });

  it('shows "Xác nhận của Tổng giám đốc" to a CEO or a requester only (FIN-02 H32, R55)', () => {
    const forParticipant = getVisibleAdminTabs(ADMIN_TABS, [], true).map(({ id }) => id);
    expect(forParticipant).toEqual(['ceoApprovals']);
    expect(
      getVisibleAdminTabs(ADMIN_TABS, [view(EAuditModule.Fin01)], false).map(({ id }) => id),
    ).not.toContain('ceoApprovals');
  });
});

describe('getVisibleAdminTabs for an active director without a cell', () => {
  it('shows the tab of the users, and no other of FIN-01 (US-06 H41)', () => {
    const idsOf = (isParticipant: boolean, isActiveDirector: boolean): string[] =>
      getVisibleAdminTabs(ADMIN_TABS, [], isParticipant, isActiveDirector).map(({ id }) => id);
    expect(idsOf(false, true)).toEqual(['users']);
    expect(idsOf(true, true)).toEqual(['users', 'ceoApprovals']);
    expect(idsOf(false, false)).toEqual([]);
  });
});

describe('getVisibleCatalogGroups', () => {
  const entryIdsFor = (permissions: string[], isCompanyActive = true): string[][] =>
    getVisibleCatalogGroups(CATALOG_GROUPS, permissions, isCompanyActive).map(({ entries }) =>
      entries.map(({ id }) => id),
    );

  it('H01 keeps the entries whose module the user may view, by group', () => {
    expect(entryIdsFor([view(EAuditModule.Fin02), view(EAuditModule.Fin03)])).toEqual([
      ['accounts', 'misaAccounts'],
      ['fiscalYears', 'accountingPolicies'],
      ['currencies', 'cashSources'],
      ['expenseItems', 'projects'],
      ['voucherTypes', 'numberingRules', 'sampleEntries', 'defaultAccounts'],
      ['reportLines', 'cashFlowMappings'],
      ['partners', 'partnerMergeSuggestions'],
    ]);
  });

  // FIN-03 UC 4.1: the import screen is for whoever may add partners, as its button is.
  it('adds the screens that only write for whoever may write there, at an active company', () => {
    const create = composePermissionCode(EAuditModule.Fin03, EPermissionAction.Create);
    const cells = [view(EAuditModule.Fin03), create];

    expect(entryIdsFor(cells)).toEqual([['partners', 'partnerImport', 'partnerMergeSuggestions']]);
    expect(entryIdsFor(cells, false)).toEqual([['partners', 'partnerMergeSuggestions']]);
    expect(entryIdsFor([create])).toEqual([]);
  });

  it('E14 drops a group left without an entry', () => {
    expect(entryIdsFor([view(EAuditModule.Fin03)])).toEqual([
      ['partners', 'partnerMergeSuggestions'],
    ]);
    expect(entryIdsFor([])).toEqual([]);
  });
});
