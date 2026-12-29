import { EAuditModule, EPermissionAction } from '@finny/shared';

import { APP_PATHS } from './paths';

/** One entry of the "Danh mục" page: the way to one catalogue screen. */
export interface ICatalogEntry {
  id: string;
  /** Key of the name of the screen in the `common` namespace. */
  labelKey: `catalog.entry.${string}`;
  path: string;
  /** The entry shows to a user who may View this permission module. */
  viewModule: EAuditModule;
  /** The write cell of that module the screen needs too, for one that only writes. */
  writeAction?: EPermissionAction;
}

export interface ICatalogGroup {
  id: string;
  titleKey: `catalog.group.${string}`;
  entries: ICatalogEntry[];
}

/**
 * Figma 383:700 "Lối vào Danh mục", in the order of the design. Only the screens that exist are
 * listed: a catalogue adds its entry here when its screen is built.
 */
export const CATALOG_GROUPS: ICatalogGroup[] = [
  {
    id: 'accounts',
    titleKey: 'catalog.group.accounts',
    entries: [
      {
        id: 'accounts',
        labelKey: 'catalog.entry.accounts',
        path: APP_PATHS.accounts,
        viewModule: EAuditModule.Fin02,
      },
      {
        id: 'misaAccounts',
        labelKey: 'catalog.entry.misaAccounts',
        path: APP_PATHS.misaAccounts,
        viewModule: EAuditModule.Fin02,
      },
    ],
  },
  {
    id: 'periods',
    titleKey: 'catalog.group.periods',
    entries: [
      {
        id: 'fiscalYears',
        labelKey: 'catalog.entry.fiscalYears',
        path: APP_PATHS.fiscalYears,
        viewModule: EAuditModule.Fin02,
      },
      {
        id: 'accountingPolicies',
        labelKey: 'catalog.entry.accountingPolicies',
        path: APP_PATHS.accountingPolicies,
        viewModule: EAuditModule.Fin02,
      },
    ],
  },
  {
    id: 'money',
    titleKey: 'catalog.group.money',
    entries: [
      {
        id: 'currencies',
        labelKey: 'catalog.entry.currencies',
        path: APP_PATHS.currencies,
        viewModule: EAuditModule.Fin02,
      },
      {
        id: 'cashSources',
        labelKey: 'catalog.entry.cashSources',
        path: APP_PATHS.cashSources,
        viewModule: EAuditModule.Fin02,
      },
    ],
  },
  {
    id: 'costs',
    titleKey: 'catalog.group.costs',
    entries: [
      {
        id: 'expenseItems',
        labelKey: 'catalog.entry.expenseItems',
        path: APP_PATHS.expenseItems,
        viewModule: EAuditModule.Fin02,
      },
      {
        id: 'projects',
        labelKey: 'catalog.entry.projects',
        path: APP_PATHS.projects,
        viewModule: EAuditModule.Fin02,
      },
    ],
  },
  {
    id: 'documents',
    titleKey: 'catalog.group.documents',
    entries: [
      {
        id: 'voucherTypes',
        labelKey: 'catalog.entry.voucherTypes',
        path: APP_PATHS.voucherTypes,
        viewModule: EAuditModule.Fin02,
      },
      {
        id: 'numberingRules',
        labelKey: 'catalog.entry.numberingRules',
        path: APP_PATHS.numberingRules,
        viewModule: EAuditModule.Fin02,
      },
      {
        id: 'sampleEntries',
        labelKey: 'catalog.entry.sampleEntries',
        path: APP_PATHS.sampleEntries,
        viewModule: EAuditModule.Fin02,
      },
      {
        id: 'defaultAccounts',
        labelKey: 'catalog.entry.defaultAccounts',
        path: APP_PATHS.defaultAccounts,
        viewModule: EAuditModule.Fin02,
      },
    ],
  },
  {
    id: 'reports',
    titleKey: 'catalog.group.reports',
    entries: [
      {
        id: 'reportLines',
        labelKey: 'catalog.entry.reportLines',
        path: APP_PATHS.reportLines,
        viewModule: EAuditModule.Fin02,
      },
      {
        id: 'cashFlowMappings',
        labelKey: 'catalog.entry.cashFlowMappings',
        path: APP_PATHS.cashFlowMappings,
        viewModule: EAuditModule.Fin02,
      },
    ],
  },
  {
    id: 'partners',
    titleKey: 'catalog.group.partners',
    entries: [
      {
        id: 'partners',
        labelKey: 'catalog.entry.partners',
        path: APP_PATHS.partners,
        viewModule: EAuditModule.Fin03,
      },
      {
        id: 'partnerImport',
        labelKey: 'catalog.entry.partnerImport',
        path: APP_PATHS.partnerImport,
        viewModule: EAuditModule.Fin03,
        writeAction: EPermissionAction.Create,
      },
      {
        id: 'partnerMergeSuggestions',
        labelKey: 'catalog.entry.partnerMergeSuggestions',
        path: APP_PATHS.partnerMergeSuggestions,
        viewModule: EAuditModule.Fin03,
      },
    ],
  },
];
