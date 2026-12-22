import { PeriodHistoryDialog } from './period-history-dialog';
import { PeriodLockDialog } from './period-lock-dialog';
import { PeriodReopenDialog } from './period-reopen-dialog';
import { PeriodWithdrawDialog } from './period-withdraw-dialog';

import type { IAccountingPeriodListItem, IFiscalYearDetail } from '@finny/shared';

import type { TPeriodAction } from './accounting-period-table';

export interface IPeriodDialog {
  action: Exclude<TPeriodAction, 'checkLedger'>;
  period: IAccountingPeriodListItem;
}

interface IPeriodDialogsProps {
  dialog: IPeriodDialog | null;
  fiscalYear: IFiscalYearDetail;
  onClose: () => void;
  /** A write is done: the row to select and the toast of Bảng 3.2, with its second line. */
  onDone: (period: IAccountingPeriodListItem, text: string, description?: string) => void;
  /** A failure mid-way (Khóa 5a): the dialog closes and the page says so. */
  onFailed: (text: string) => void;
}

/** The dialog a button of a row opens. */
export const PeriodDialogs = ({
  dialog,
  fiscalYear,
  onClose,
  onDone,
  onFailed,
}: IPeriodDialogsProps) => {
  if (dialog?.action === 'lock') {
    return (
      <PeriodLockDialog
        onClose={onClose}
        onFailed={onFailed}
        onLocked={onDone}
        period={dialog.period}
        year={fiscalYear.year}
      />
    );
  }
  if (dialog?.action === 'reopen') {
    return (
      <PeriodReopenDialog
        onClose={onClose}
        onDone={onDone}
        onFailed={onFailed}
        period={dialog.period}
      />
    );
  }
  if (dialog?.action === 'withdraw') {
    return <PeriodWithdrawDialog onClose={onClose} onDone={onDone} period={dialog.period} />;
  }
  if (dialog?.action === 'history') {
    return <PeriodHistoryDialog onClose={onClose} period={dialog.period} />;
  }
  return null;
};
