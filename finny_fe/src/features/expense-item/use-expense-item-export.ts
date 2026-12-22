import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getVnTodayIso, saveWorkbook } from '@/lib';
import { useToast } from '@mindra-ui';

import {
  buildExpenseItemExportSheets,
  getExpenseItemExportFileName,
} from './expense-item-export-workbook';

import type { IExpenseTreeRow } from './expense-item-view';

/**
 * "Xuất ra Excel" (4.8 bước 1): the rows the filters show, written by the browser. No row: no
 * file. A file that cannot be written is said as 4.1 ngoại lệ 6b.
 */
export const useExpenseItemExport = () => {
  const { t } = useTranslation('expenseItem');
  const { showToast } = useToast();
  const [isExporting, setIsExporting] = useState(false);

  const start = async (rows: readonly IExpenseTreeRow[]): Promise<void> => {
    if (rows.length === 0) {
      showToast(t('error.exportEmpty'), 'destructive');
      return;
    }
    setIsExporting(true);
    try {
      await saveWorkbook(
        buildExpenseItemExportSheets(rows, t),
        getExpenseItemExportFileName(getVnTodayIso(), t),
      );
      showToast(t('notice.exported', { count: rows.length }));
    } catch {
      showToast(t('error.exportFailed'), 'destructive');
    } finally {
      setIsExporting(false);
    }
  };

  return { start, isExporting };
};
