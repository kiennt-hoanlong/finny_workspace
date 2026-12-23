import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';

import { useDeleteReportLineAccountMutation } from '../hooks';
import { useReportLineErrorText } from '../use-report-line-error-text';

import type { IReportLine, IReportLineAccount } from '@finny/shared';

interface IReportLineDeleteDialogProps {
  line: IReportLine;
  row: IReportLineAccount;
  onClose: () => void;
  onDeleted: () => void;
}

/** "Xóa" (4.5 bước 6): asked first, in red (QT-93 d); a refusal stays in the question. */
export const ReportLineDeleteDialog = ({
  line,
  row,
  onClose,
  onDeleted,
}: IReportLineDeleteDialogProps) => {
  const { t } = useTranslation('reportLine');
  const errorText = useReportLineErrorText();
  const remove = useDeleteReportLineAccountMutation(onDeleted);

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('dialog.deleteConsequence')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      question={t('dialog.deleteQuestion', { account: row.account?.code ?? '', line: line.code })}
      onConfirm={() =>
        remove.mutate({ lineId: line.id, id: row.id, expectedUpdatedAt: row.updatedAt })
      }
    />
  );
};
