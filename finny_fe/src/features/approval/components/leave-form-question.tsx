import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from './confirm-question-dialog';

import type { ILeaveWords } from '@/lib';

interface ILeaveFormQuestionProps {
  isOpen: boolean;
  onStay: () => void;
  onLeave: () => void;
  /** The question of a form that has its own, in place of MSG-CHUNG-37. */
  words?: ILeaveWords | null;
}

/**
 * FIN-02 QT-93 i: "Hủy" or Esc on a form with typed data asks first, "Ở lại" keeps the data
 * (FIN-01 mục 6 dòng 19 g).
 */
export const LeaveFormQuestion = ({ isOpen, onStay, onLeave, words }: ILeaveFormQuestionProps) => {
  const { t } = useTranslation('approval');

  return (
    <ConfirmQuestionDialog
      cancelLabel={words?.stayLabel ?? t('action.stay')}
      confirmLabel={words?.leaveLabel ?? t('action.leave')}
      consequence={words?.consequence}
      isDestructive={words?.isDestructive}
      isOpen={isOpen}
      onCancel={onStay}
      onConfirm={onLeave}
      question={words?.question ?? t('dialog.unsaved')}
    />
  );
};
