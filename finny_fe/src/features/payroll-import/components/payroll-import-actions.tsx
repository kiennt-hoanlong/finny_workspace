import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PAYROLL_IMPORTS_PATH } from '@/features/journal';
import { Button } from '@mindra-ui';

import { usePayrollImportRights } from '../use-payroll-import-rights';
import styles from './payroll-import-actions.module.css';
import { PayrollImportUndoDialog } from './payroll-import-undo-dialog';
import { PostPayrollImportDialog } from './post-payroll-import-dialog';

import type { IPayrollImport } from '@finny/shared';

import type { IPayrollPostOutcome } from '../types';
import type { TPayrollImportAction } from '../use-payroll-import-action-problem';

interface IPayrollImportActionsProps {
  payrollImport: IPayrollImport;
  /** "Ghi sổ lần nhập" left drafts behind: what the page is to tell. */
  onHeld: (outcome: IPayrollPostOutcome) => void;
}

/**
 * The buttons at the end of the title row of an import (design 4.16 bước 4): "Xóa lần nhập" or "Hủy
 * lần nhập", then the main "Ghi sổ lần nhập" as long as drafts are left. Once the import is posted
 * whole, cancelled or deleted, the list is shown again, as the design does.
 */
export const PayrollImportActions = ({ payrollImport, onHeld }: IPayrollImportActionsProps) => {
  const { t } = useTranslation('payrollImport');
  const navigate = useNavigate();
  const actions = usePayrollImportRights()(payrollImport);
  const [open, setOpen] = useState<TPayrollImportAction | null>(null);
  // A dialog stays open over an import someone else has just acted on: it says so.
  if (actions.length === 0 && open === null) return null;

  const close = (): void => setOpen(null);
  const backToList = (): void => {
    // The page of an import deleted is not one to come back to.
    void navigate(PAYROLL_IMPORTS_PATH, { replace: open === 'delete' });
  };
  const handleHeld = (outcome: IPayrollPostOutcome): void => {
    close();
    onHeld(outcome);
  };

  return (
    <div className={styles.actions}>
      {actions.map((action) => (
        <Button
          key={action}
          onClick={() => setOpen(action)}
          variant={action === 'post' ? 'default' : 'outline'}
        >
          {t(`action.${action}.open`)}
        </Button>
      ))}
      {open === 'post' ? (
        <PostPayrollImportDialog
          onClose={close}
          onHeld={handleHeld}
          onPosted={backToList}
          payrollImport={payrollImport}
        />
      ) : null}
      {open === 'cancel' || open === 'delete' ? (
        <PayrollImportUndoDialog
          action={open}
          onClose={close}
          onDone={backToList}
          payrollImport={payrollImport}
        />
      ) : null}
    </div>
  );
};
