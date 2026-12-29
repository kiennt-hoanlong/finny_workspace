import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';

import { useDeactivateDefaultAccountMutation } from '../hooks';
import { useDefaultAccountErrorText } from '../use-default-account-error-text';
import { useDefaultAccountLabels } from '../use-default-account-labels';

import type { IDefaultAccount } from '@finny/shared';

interface IDefaultAccountDeactivateDialogProps {
  row: IDefaultAccount;
  onClose: () => void;
  onDone: (saved: IDefaultAccount) => void;
}

/**
 * "Ngừng dùng" (4.12 bước 5): asked first, in the main colour (QT-93 d); a refusal stays in it.
 */
export const DefaultAccountDeactivateDialog = ({
  row,
  onClose,
  onDone,
}: IDefaultAccountDeactivateDialogProps) => {
  const { t } = useTranslation('defaultAccount');
  const errorText = useDefaultAccountErrorText();
  const { rowNameOf } = useDefaultAccountLabels();
  const deactivate = useDeactivateDefaultAccountMutation(onDone);

  return (
    <ConfirmQuestionDialog
      isOpen
      confirmLabel={t('action.deactivate')}
      consequence={t('dialog.deactivateConsequence')}
      errorText={deactivate.error ? errorText(deactivate.error) : null}
      isPending={deactivate.isPending}
      onCancel={onClose}
      onConfirm={() => deactivate.mutate({ id: row.id, expectedUpdatedAt: row.updatedAt })}
      question={t('dialog.deactivateQuestion', rowNameOf(row))}
    />
  );
};
