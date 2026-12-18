import { useTranslation } from 'react-i18next';

import { GridActionsCell, GridCell, MenuItem } from '@mindra-ui';

import { formatSalaryMonth } from '../format';

import type { IPayrollImport } from '@finny/shared';

import type { TPayrollImportAction } from '../use-payroll-import-action-problem';

interface IPayrollImportRowActionsProps {
  payrollImport: IPayrollImport;
  actions: TPayrollImportAction[];
  className?: string;
  onAction: (action: TPayrollImportAction, payrollImport: IPayrollImport) => void;
}

/**
 * "Hủy lần nhập" or "Xóa lần nhập" from a row of the list (design 4.16 bước 7 and 8 open their
 * dialogs there; the design draws no button for it: a menu at the end of the row). Posting is
 * left to the page of the import, where its figures are checked first (bước 4 and 5).
 */
export const PayrollImportRowActions = ({
  payrollImport,
  actions,
  className,
  onAction,
}: IPayrollImportRowActionsProps) => {
  const { t } = useTranslation('payrollImport');
  if (actions.length === 0) return <GridCell className={className} />;

  return (
    <GridActionsCell
      className={className}
      label={t('list.actions')}
      menuLabel={t('list.actionsOf', { month: formatSalaryMonth(payrollImport.salaryMonth) })}
    >
      {actions.map((action) => (
        <MenuItem
          key={action}
          onSelect={() => onAction(action, payrollImport)}
          variant="destructive"
        >
          {t(`action.${action}.open`)}
        </MenuItem>
      ))}
    </GridActionsCell>
  );
};
