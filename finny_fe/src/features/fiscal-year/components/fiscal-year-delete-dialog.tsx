import { useTranslation } from 'react-i18next';

import { useDeleteFiscalYearMutation } from '../hooks';
import { useFiscalYearErrorText } from '../use-fiscal-year-error-text';
import { FiscalYearConfirmDialog } from './fiscal-year-confirm-dialog';

import type { IFiscalYearView } from '@finny/shared';

interface IFiscalYearDeleteDialogProps {
  year: IFiscalYearView;
  onClose: () => void;
  /** The year is gone and the list is read again. */
  onDeleted: () => void;
}

/**
 * "Xóa" of a year (UC 4.3 luồng sửa 4): the common question, "Xóa" in red. A refusal (4a, 4b, a
 * year someone else just changed) stays in the question.
 */
export const FiscalYearDeleteDialog = ({
  year,
  onClose,
  onDeleted,
}: IFiscalYearDeleteDialogProps) => {
  const { t } = useTranslation('fiscalYear');
  const errorText = useFiscalYearErrorText();
  const remove = useDeleteFiscalYearMutation(onDeleted);

  return (
    <FiscalYearConfirmDialog
      isDestructive
      isOpen
      cancelLabel={t('action.no')}
      confirmLabel={t('action.delete')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      onConfirm={() => remove.mutate({ id: year.id, expectedUpdatedAt: year.updatedAt })}
      question={t('dialog.delete', { year: year.year })}
    />
  );
};
