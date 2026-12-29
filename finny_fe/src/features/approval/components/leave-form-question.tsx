import { useTranslation } from 'react-i18next';

import { useLeaveQuestionShown } from '@/lib';

import { ConfirmQuestionDialog } from './confirm-question-dialog';

interface ILeaveFormQuestionProps {
  isOpen: boolean;
  onStay: () => void;
  onLeave: () => void;
}

/**
 * FIN-02 QT-93 i: "Hủy" or Esc on a form with typed data asks first, "Ở lại" keeps the data
 * (FIN-01 mục 6 dòng 19 g).
 */
export const LeaveFormQuestion = ({ isOpen, onStay, onLeave }: ILeaveFormQuestionProps) => {
  const { t } = useTranslation('approval');
  useLeaveQuestionShown(isOpen);

  return (
    <ConfirmQuestionDialog
      cancelLabel={t('action.stay')}
      confirmLabel={t('action.leave')}
      isOpen={isOpen}
      onCancel={onStay}
      onConfirm={onLeave}
      question={t('dialog.unsaved')}
    />
  );
};
