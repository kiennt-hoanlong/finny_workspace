import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PAYROLL_IMPORTS_PATH } from '@/features/journal';
import { Button } from '@mindra-ui';

import { usePayrollImportRights } from '../use-payroll-import-rights';
import { PayrollImportActionDialog } from './payroll-import-action-dialog';
import styles from './payroll-import-actions.module.css';

import type { IPayrollImport } from '@finny/shared';

import type { TPayrollImportAction } from '../use-payroll-import-action-problem';

/**
 * The buttons at the end of the title row of an import (design 4.16 bước 4): "Xóa lần nhập" and
 * the main "Ghi sổ lần nhập" of a draft, "Hủy lần nhập" of a posted import. Once posted or
 * deleted, the list is shown again, as design 4.16 bước 6 does; once cancelled, the page stays
 * and reads the import again.
 */
export const PayrollImportActions = ({ payrollImport }: { payrollImport: IPayrollImport }) => {
  const { t } = useTranslation('payrollImport');
  const navigate = useNavigate();
  const actions = usePayrollImportRights()(payrollImport.status);
  const [open, setOpen] = useState<TPayrollImportAction | null>(null);
  if (actions.length === 0) return null;

  const close = (): void => setOpen(null);
  const finish = (): void => {
    if (open === 'cancel') close();
    else void navigate(PAYROLL_IMPORTS_PATH, { replace: open === 'delete' });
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
      {open ? (
        <PayrollImportActionDialog
          action={open}
          onClose={close}
          onDone={finish}
          payrollImport={payrollImport}
        />
      ) : null}
    </div>
  );
};
