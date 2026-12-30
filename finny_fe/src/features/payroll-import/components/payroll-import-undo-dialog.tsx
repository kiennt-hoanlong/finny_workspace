import { CancelPayrollImportDialog } from './cancel-payroll-import-dialog';
import { DeletePayrollImportDialog } from './delete-payroll-import-dialog';

import type { IPayrollImport } from '@finny/shared';

import type { TPayrollImportUndo } from '../use-payroll-import-action-problem';

interface IPayrollImportUndoDialogProps {
  action: TPayrollImportUndo;
  payrollImport: IPayrollImport;
  onClose: () => void;
  /** The import was cancelled or deleted; its toast is on screen. */
  onDone: () => void;
}

/** The dialog that takes a whole import back, from its page or from its row of the list. */
export const PayrollImportUndoDialog = ({
  action,
  payrollImport,
  onClose,
  onDone,
}: IPayrollImportUndoDialogProps) =>
  action === 'cancel' ? (
    <CancelPayrollImportDialog
      onCancelled={onDone}
      onClose={onClose}
      payrollImport={payrollImport}
    />
  ) : (
    <DeletePayrollImportDialog onClose={onClose} onDeleted={onDone} payrollImport={payrollImport} />
  );
