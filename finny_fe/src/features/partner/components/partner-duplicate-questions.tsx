import { useTranslation } from 'react-i18next';

import { DuplicatePartnerDialog } from './duplicate-partner-dialog';
import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { useCreatePartnerFlow } from '../use-create-partner-flow';

interface IPartnerDuplicateQuestionsProps {
  flow: Pick<
    ReturnType<typeof useCreatePartnerFlow>,
    'duplicates' | 'dismissDuplicates' | 'choice' | 'supplement'
  >;
  /** Said after what "Có phải là …?" explains, e.g. that the voucher keeps its data (UC 4.4). */
  note?: string;
}

/**
 * What adding a partner may ask, wherever one is typed (UC 4.2 5e, UC 4.4 4a): "Có phải là …?",
 * the questions of its answers (QT-22 d, g), and what to fill in on the partner used (c).
 */
export const PartnerDuplicateQuestions = ({ flow, note }: IPartnerDuplicateQuestionsProps) => {
  const { t } = useTranslation('partner');
  const { duplicates, choice, supplement } = flow;

  return (
    <>
      {duplicates ? (
        <DuplicatePartnerDialog
          error={choice.existingError}
          isBusy={choice.isAddingAlias}
          note={note}
          onCreateNew={choice.createNew}
          onDismiss={flow.dismissDuplicates}
          onUseExisting={choice.chooseExisting}
          suggestions={duplicates.suggestions}
          typedName={duplicates.input.name}
        />
      ) : null}
      {/* QT-22 d and g, asked over the dialog, which stays under them. */}
      {choice.prompt ? (
        <PartnerConfirmDialog
          cancelLabel={t(`duplicate.${choice.prompt.kind}.cancel`)}
          confirmLabel={t(`duplicate.${choice.prompt.kind}.confirm`)}
          error={choice.promptError}
          isPending={choice.isPromptPending}
          onCancel={choice.cancelPrompt}
          onConfirm={choice.confirmPrompt}
          pendingLabel={t('form.saving')}
          title={t(`duplicate.${choice.prompt.kind}.title`, { code: choice.prompt.partner.code })}
        />
      ) : null}
      {/* QT-22 c, once the name is kept. With no "Hủy", Escape is "Bỏ qua". */}
      {supplement.question ? (
        <PartnerConfirmDialog
          cancelLabel={t('supplement.skip')}
          confirmLabel={t('supplement.confirm')}
          description={supplement.description}
          error={supplement.error}
          isConfirmDisabled={supplement.isConfirmDisabled}
          isPending={supplement.isPending}
          onCancel={supplement.skip}
          onConfirm={supplement.confirm}
          pendingLabel={t('form.saving')}
          title={t('supplement.title')}
        />
      ) : null}
    </>
  );
};
