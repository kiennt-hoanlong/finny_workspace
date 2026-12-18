import { CancelPayrollImportDialog } from './cancel-payroll-import-dialog';
import { DeletePayrollImportDialog } from './delete-payroll-import-dialog';
import { PostPayrollImportDialog } from './post-payroll-import-dialog';

import type { IPayrollImport } from '@finny/shared';

import type { TPayrollImportAction } from '../use-payroll-import-action-problem';

interface IPayrollImportActionDialogProps {
  action: TPayrollImportAction;
  payrollImport: IPayrollImport;
  onClose: () => void;
  /** The action went through; its toast is on screen. */
  onDone: () => void;
}

/** The dialog of one action on a whole import, from its page or from its row of the list. */
export const PayrollImportActionDialog = ({
  action,
  payrollImport,
  onClose,
  onDone,
}: IPayrollImportActionDialogProps) => {
  if (action === 'post') {
    return (
      <PostPayrollImportDialog onClose={onClose} onPosted={onDone} payrollImport={payrollImport} />
    );
  }
  if (action === 'cancel') {
    return (
      <CancelPayrollImportDialog
        onCancelled={onDone}
        onClose={onClose}
        payrollImport={payrollImport}
      />
    );
  }
  return (
    <DeletePayrollImportDialog onClose={onClose} onDeleted={onDone} payrollImport={payrollImport} />
  );
};
