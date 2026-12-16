/** FIN-13 QT-82: a payroll file of a month before Finny, one draft entry per employee. */

export const EPayrollImportStatus = {
  Draft: 'DRAFT',
  Posted: 'POSTED',
  Cancelled: 'CANCELLED',
} as const;

export type EPayrollImportStatus = (typeof EPayrollImportStatus)[keyof typeof EPayrollImportStatus];
