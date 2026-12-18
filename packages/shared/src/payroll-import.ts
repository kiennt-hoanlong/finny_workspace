/** FIN-13 QT-82: a payroll file of a month before Finny, one draft entry per employee. */

export const EPayrollImportStatus = {
  Draft: 'DRAFT',
  Posted: 'POSTED',
  Cancelled: 'CANCELLED',
} as const;

export type EPayrollImportStatus = (typeof EPayrollImportStatus)[keyof typeof EPayrollImportStatus];

/**
 * The last day entered after the fact (UC 4.16 1b): the months from a company's first period on
 * Finny to 12/2026. From 01/2027 the books are kept on Finny as the work happens.
 */
export const CATCH_UP_LAST_DAY = '2026-12-31';
