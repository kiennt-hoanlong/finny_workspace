import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { useFocusAfterSend } from '@/lib';
import { Button, formatVnNumber } from '@mindra-ui';

import { formatImportMark } from '../file-text';
import { useDismissPayrollMark } from '../use-dismiss-payroll-mark';
import { PayrollDraftRows } from './payroll-draft-rows';

import type { IPayrollImportDetail, IPayrollImportMark } from '@finny/shared';

interface IPayrollImportMarksProps {
  detail: IPayrollImportDetail;
  /** The draft that may go without its department from now on. */
  onDismissed: (entryId: string) => void;
}

/**
 * "Dòng cần bổ sung trước khi ghi sổ" (UC 4.16, 2j and 2k), which the design leaves out: the rows
 * taken in without a department they need, or with one that cannot be used, until their drafts have
 * one. A row that may go without is told so with "Đã kiểm, bỏ dấu", for Sửa of FIN-13.
 */
export const PayrollImportMarks = ({ detail, onDismissed }: IPayrollImportMarksProps) => {
  const { t } = useTranslation('payrollImport');
  const canUpdate = useWritePermission(EAuditModule.Fin13, EPermissionAction.Update);
  const { dismiss, isPending, pendingEntryId } = useDismissPayrollMark(detail.id, onDismissed);
  useFocusAfterSend(isPending);
  const { marks } = detail;

  const renderDismiss = ({ entryId, lineNo }: IPayrollImportMark) => {
    const isDismissing = pendingEntryId === entryId;
    return (
      <Button
        aria-label={isDismissing ? undefined : t('detail.marks.dismissOf', { line: lineNo })}
        disabled={isPending}
        onClick={() => dismiss(entryId)}
        size="sm"
        variant="outline"
      >
        {isDismissing ? t('detail.marks.dismissing') : t('detail.marks.dismiss')}
      </Button>
    );
  };

  return (
    <PayrollDraftRows
      textLabel={t('detail.marks.column')}
      title={t('detail.marks.title')}
      note={t('detail.marks.count', {
        count: marks.length,
        total: formatVnNumber(marks.length, 0),
      })}
      rows={marks.map((mark) => ({
        key: mark.entryId,
        entryId: mark.entryId,
        employeeCode: mark.employeeCode ?? '',
        lineNo: mark.lineNo,
        text: formatImportMark(t, mark),
        action: mark.canDismiss && canUpdate ? renderDismiss(mark) : null,
      }))}
    />
  );
};
