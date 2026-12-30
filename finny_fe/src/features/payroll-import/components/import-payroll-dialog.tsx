import { useTranslation } from 'react-i18next';

import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '@/features/journal';
import { useHoldEscape } from '@/lib';
import { Dialog, DialogDescription, DialogHeader, DialogTitle, Skeleton } from '@mindra-ui';

import { pickDefaultAccounts } from '../default-accounts';
import { useCreatePayrollImportMutation } from '../hooks';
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

/**
 * Dialog "Nhập bảng lương" (design 4.16 bước 2, Figma 1665:235168): 640px wide, a rule under the
 * title. It stays open while the file is sent, which cannot be called back, and on a refusal. The
 * boxes wait for the accounts they are filled in with.
 */
export const ImportPayrollDialog = ({
  catchUp,
  onClose,
  onImported,
}: IImportPayrollDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const { options, isLoading } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const mutation = useCreatePayrollImportMutation();
  useHoldEscape(mutation.isPending);
  const handleOpenChange = (): void => {
    if (!mutation.isPending) onClose();
  };

  return (
    <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
      <DialogHeader className={styles.header}>
        <DialogTitle>{t('dialog.title')}</DialogTitle>
        <DialogDescription>{t('dialog.description')}</DialogDescription>
      </DialogHeader>
      {isLoading ? (
        <Skeleton aria-busy="true" className={styles.skeleton} />
      ) : (
        <ImportPayrollForm
          accounts={pickDefaultAccounts(options)}
          catchUp={catchUp}
          mutation={mutation}
          onCancel={onClose}
          onImported={onImported}
        />
      )}
    </Dialog>
  );
};
