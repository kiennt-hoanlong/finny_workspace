import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';

import { composeMappingName, getMappingParts } from '../cash-flow-mapping-view';
import { useDeleteMappingMutation } from '../hooks';
import { useCashFlowMappingErrorText } from '../use-cash-flow-mapping-error-text';

import type { ICashFlowMapping } from '@finny/shared';

interface ICashFlowMappingDeleteDialogProps {
  row: ICashFlowMapping;
  onClose: () => void;
  onDeleted: () => void;
}

/** "Xóa" (4.19 bước 7): asked first, in red (QT-93 d); a refusal stays in the question. */
export const CashFlowMappingDeleteDialog = ({
  row,
  onClose,
  onDeleted,
}: ICashFlowMappingDeleteDialogProps) => {
  const { t } = useTranslation('cashFlowMapping');
  const errorText = useCashFlowMappingErrorText();
  const remove = useDeleteMappingMutation(onDeleted);

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.deleteRow')}
      consequence={t('dialog.deleteConsequence')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      onConfirm={() => remove.mutate({ id: row.id, expectedUpdatedAt: row.updatedAt })}
      question={t('dialog.deleteQuestion', { row: composeMappingName(t, getMappingParts(row)) })}
    />
  );
};
