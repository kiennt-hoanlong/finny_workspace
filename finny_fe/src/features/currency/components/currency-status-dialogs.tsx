import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';

import { useDeactivateCurrencyMutation, useDeleteCurrencyMutation } from '../hooks';
import { useCurrencyErrorText } from '../use-currency-error-text';

import type { ICurrency } from '@finny/shared';

interface ICurrencyQuestionProps {
  currency: ICurrency;
  onClose: () => void;
  /** Done, and the list read again. */
  onDone: () => void;
}

/** "Ngừng dùng" (UC 4.13 bước 4): asked first (QT-93 d); 2c and 2g stay in the question. */
export const CurrencyDeactivateDialog = ({ currency, onClose, onDone }: ICurrencyQuestionProps) => {
  const { t } = useTranslation('currency');
  const errorText = useCurrencyErrorText();
  const deactivate = useDeactivateCurrencyMutation(onDone);

  return (
    <ConfirmQuestionDialog
      isOpen
      confirmLabel={t('action.deactivate')}
      consequence={t('dialog.deactivateConsequence')}
      errorText={deactivate.error ? errorText(deactivate.error) : null}
      isPending={deactivate.isPending}
      onCancel={onClose}
      question={t('dialog.deactivateQuestion', { code: currency.code })}
      onConfirm={() =>
        deactivate.mutate({ code: currency.code, expectedUpdatedAt: currency.updatedAt })
      }
    />
  );
};

/** "Xóa" (UC 4.13 bước 6): asked first, "Xóa" in red; 2d and issue #25 câu 1 stay in it. */
export const CurrencyDeleteDialog = ({ currency, onClose, onDone }: ICurrencyQuestionProps) => {
  const { t } = useTranslation('currency');
  const errorText = useCurrencyErrorText();
  const remove = useDeleteCurrencyMutation(onDone);

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('dialog.deleteConsequence')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      question={t('dialog.deleteQuestion', { code: currency.code })}
      onConfirm={() =>
        remove.mutate({ code: currency.code, expectedUpdatedAt: currency.updatedAt })
      }
    />
  );
};
