export const LOCALES = ['vi', 'en'] as const;
export type TLocale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: TLocale = 'vi';

/** Remembers the visitor's choice. Not sensitive, so readable by client JS. */
export const LOCALE_COOKIE = 'NEXT_LOCALE';
export const LOCALE_COOKIE_MAX_AGE_MINUTES = 60 * 24 * 365;

/** Namespaces preloaded for every page. Each namespace = one JSON file per locale. */
export const LIST_NS_I18N = [
  'common',
  'partner',
  'profile',
  'user',
  'company',
  'department',
  'employee',
  'role',
  'accessReview',
  'account',
  'journal',
  'journalBook',
  'ledger',
  'reconciliation',
  'payrollImport',
  'entryImport',
  'journalAmend',
  'misaVersion',
  'cashFlow',
  'fiscalYear',
  'currency',
  'cashSource',
  'expenseItem',
  'project',
  'misaAccount',
  'approval',
  'accountingPolicy',
  'voucherType',
  'numberingRule',
  'sampleEntry',
  'defaultAccount',
  'reportLine',
  'cashFlowMapping',
  'pendingApproval',
  'payrollRequest',
] as const;
export type TNamespace = (typeof LIST_NS_I18N)[number];

export type TLocaleResources = Record<TNamespace, Record<string, unknown>>;

export const isLocale = (value: unknown): value is TLocale =>
  typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
