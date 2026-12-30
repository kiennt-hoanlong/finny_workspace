import { useTranslation } from 'react-i18next';

import { useAccountListQuery } from '@/features/account';
import { LeaveFormQuestion, ReadGateDialog } from '@/features/approval';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '@/features/journal';
import { useReadFailureText } from '@/features/list-filter';
import { useHoldEscape, useKeptRead } from '@/lib';
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from '@mindra-ui';

import { pickDefaultAccounts } from '../default-accounts';
import { useImportPayrollForm } from '../use-import-payroll-form';
import styles from './import-payroll-dialog.module.css';
import { ImportPayrollForm } from './import-payroll-form';

import type { IAccountingCatchUpRange, IPayrollImport } from '@finny/shared';

interface IImportPayrollDialogProps {
  /** The months the company catches up on. */
  catchUp: IAccountingCatchUpRange;
  onClose: () => void;
  /** The file was taken in: the import it made. */
  onImported: (payrollImport: IPayrollImport) => void;
}

/** The dialog with its boxes, once the accounts they are filled in with are read. */
const ImportPayrollFormDialog = ({ catchUp, onClose, onImported }: IImportPayrollDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const { options } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const accounts = pickDefaultAccounts(options);
  const form = useImportPayrollForm({ catchUp, accounts, onClose, onImported });
  useHoldEscape(form.isPending);
  const handleOpenChange = (): void => {
    if (!form.isPending) form.requestClose();
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
        <DialogHeader className={styles.header}>
          <DialogTitle>{t('dialog.title')}</DialogTitle>
          <DialogDescription>{t('dialog.description')}</DialogDescription>
        </DialogHeader>
        <ImportPayrollForm form={form} />
      </Dialog>
      <LeaveFormQuestion {...form.leaveQuestion} />
    </>
  );
};

/**
 * Dialog "Nhập bảng lương" (design 4.16 bước 2, Figma 1665:235168): 640px wide, a rule under the
 * title. It stays open while the file is sent, which cannot be called back, and on a refusal.
 *
 * `ReadGateDialog` stands there until the accounts are read. No box may come on screen before: each
 * reads the accounts that failed once more, and waiting for that read takes the form away again.
 */
export const ImportPayrollDialog = (props: IImportPayrollDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const describeFailure = useReadFailureText();
  const accounts = useKeptRead(useAccountListQuery(POSTING_ACCOUNT_FILTER), {
    isKeptWhenRefused: true,
  });
  if (accounts.data) return <ImportPayrollFormDialog {...props} />;
  const { onClose } = props;
  return (
    <ReadGateDialog
      closeLabel={t('dialog.cancel')}
      describeError={describeFailure}
      onClose={onClose}
      reads={[accounts]}
      title={t('dialog.title')}
    />
  );
};
