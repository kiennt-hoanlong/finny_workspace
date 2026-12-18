import { APP_PATHS } from '@/constants';

/** The landing page of the "Kế toán" group. */
export const ACCOUNTING_PATH = APP_PATHS.ledger;
export const NEW_JOURNAL_ENTRY_PATH = APP_PATHS.journalEntryNew;
/** The "Bút toán nháp và đã hủy" tab of "Sổ Nhật ký chung" (UC 4.7 bước 10). */
export const JOURNAL_DRAFTS_PATH = `${APP_PATHS.journal}?tab=drafts`;
export const RECONCILIATION_PATH = APP_PATHS.reconciliation;
export const PAYROLL_IMPORTS_PATH = APP_PATHS.payrollImports;
export const ENTRY_IMPORTS_PATH = APP_PATHS.entryImports;
