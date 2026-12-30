import { EPayrollImportStatus, SALARY_MONTH_PATTERN } from '@finny/shared';

import { formatMonth } from '@/features/journal';

import type { IAccountingCatchUpRange, IPayrollImport } from '@finny/shared';

/** "09/2026" of the salary month `2026-09`: written as the books write the month of a period. */
export const formatSalaryMonth = (month: string): string => formatMonth(`${month}-01`);

const TYPED_MONTH = /^(\d{1,2})\/(\d{4})$/;

/** `2026-09` of "09/2026" or "9/2026" as typed. `null` for anything that is no month. */
export const parseSalaryMonth = (text: string): string | null => {
  const [, month = '', year = ''] = TYPED_MONTH.exec(text.trim()) ?? [];
  const iso = `${year}-${month.padStart(2, '0')}`;
  return SALARY_MONTH_PATTERN.test(iso) ? iso : null;
};

/** Whether `month` (`YYYY-MM`) is one the company catches up on. The range holds days. */
export const isCatchUpMonth = (month: string, { from, to }: IAccountingCatchUpRange): boolean =>
  month >= from.slice(0, 7) && month <= to.slice(0, 7);

/** The name "Tải mẫu tệp" saves the template of Bảng 4.16a under. */
export const PAYROLL_TEMPLATE_FILE_NAME = 'mau-bang-luong-nhap-bu.xlsx';

/** "Đã ghi sổ một phần" (UC 4.16, 5a and 5d): some entries are posted, the others still drafts. */
export const PARTLY_POSTED = 'PARTLY_POSTED';

/** What an import is on screen ("Vòng đời" of UC 4.16). */
export type TPayrollImportState = EPayrollImportStatus | typeof PARTLY_POSTED;

export const getPayrollImportState = ({
  status,
  draftCount,
}: Pick<IPayrollImport, 'status' | 'draftCount'>): TPayrollImportState =>
  status === EPayrollImportStatus.Posted && draftCount > 0 ? PARTLY_POSTED : status;
