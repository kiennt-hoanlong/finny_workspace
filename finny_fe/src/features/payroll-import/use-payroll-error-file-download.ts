import { EPayrollImportColumn, PAYROLL_IMPORT_AMOUNT_COLUMNS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { buildErrorRowsWorkbook, getErrorFileName, useWorkbookDownload } from '@/lib';

import { formatSkipReason } from './file-text';
import { usePayrollImportErrorRowsMutation } from './hooks';
import { usePayrollImportErrorText } from './use-payroll-import-error-text';

import type { IPayrollImport } from '@finny/shared';

import type { IWorkbookFile } from '@/lib';

const AMOUNT_COLUMNS: ReadonlySet<EPayrollImportColumn> = new Set(PAYROLL_IMPORT_AMOUNT_COLUMNS);

/**
 * "Tải tệp lỗi" (UC 4.16 bước 3): the rows of the file that were left out, in the columns of the
 * template, then "Lỗi" with every reason. The file is read again by the API, which logs each time;
 * what went wrong is told next to the button.
 */
export const usePayrollErrorFileDownload = ({
  id,
  salaryMonth,
}: Pick<IPayrollImport, 'id' | 'salaryMonth'>) => {
  const { t } = useTranslation('payrollImport');
  const describe = usePayrollImportErrorText();
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const { mutateAsync: readRows } = usePayrollImportErrorRowsMutation();
  const { save, isSaving, failure } = useWorkbookDownload();

  const build = async (): Promise<IWorkbookFile> => {
    const { fileName, rows } = await readRows(id);
    const sheets = buildErrorRowsWorkbook({
      sheetName: t('detail.skippedCard.sheet'),
      columns: Object.values(EPayrollImportColumn).map((key) => ({
        key,
        header: t(`fileColumn.${key}`),
        isAmount: AMOUNT_COLUMNS.has(key),
      })),
      errorHeader: t('detail.skippedCard.errorColumn'),
      rows: rows.map(({ lineNo, cells, reasons }) => {
        const row = { lineNo, employeeCode: String(cells.employeeCode ?? '') };
        return {
          cells,
          errors: reasons.map((reason) =>
            formatSkipReason(t, row, reason, { company, salaryMonth }),
          ),
        };
      }),
    });
    return { sheets, fileName: getErrorFileName(fileName) };
  };

  const getErrorText = (): string | null => {
    if (!failure) return null;
    return failure.step === 'write' ? t('detail.skippedCard.fileFailed') : describe(failure.error);
  };

  return {
    download: (): void => {
      void save(build);
    },
    isDownloading: isSaving,
    errorText: getErrorText(),
  };
};
