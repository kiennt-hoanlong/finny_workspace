import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';

interface IAccountHolderQuestionProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * "Chủ tài khoản khác tên đối tác. …" over "Thêm tài khoản" and "Sửa tài khoản" (UC 4.5, 3g):
 * "Không" goes back to the dialog, "Vẫn lưu" saves (`useAccountHolderQuestion`).
 */
export const AccountHolderQuestion = (props: IAccountHolderQuestionProps) => {
  const { t } = useTranslation('partner');

  return (
    <ConfirmQuestionDialog
      {...props}
      confirmLabel={t('bank.holderQuestion.save')}
      question={t('bank.holderQuestion.question')}
    />
  );
};
