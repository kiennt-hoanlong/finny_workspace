import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getErrorTextKey, useUnsavedChanges } from '@/lib';

import { getPartnerPath, PARTNERS_PATH } from '../config';
import { useCreatePartnerFlow } from '../use-create-partner-flow';
import { setPartnerServerError, usePartnerForm } from '../use-partner-form';
import { DuplicatePartnerDialog } from './duplicate-partner-dialog';
import { PartnerConfirmDialog } from './partner-confirm-dialog';
import { PartnerForm } from './partner-form';

import type { IPartner } from '@finny/shared';

/**
 * "Thêm đối tác" of design 4.2. Saving opens the new partner; a partner that looks like one
 * already in the directory first brings up the "Có phải là …?" dialog (QT-21), and using that
 * partner opens it, once the user said whether to fill in what it lacks (QT-22 c).
 */
export const CreatePartnerForm = () => {
  const { t } = useTranslation(['partner', 'common']);
  const navigate = useNavigate();
  const form = usePartnerForm();
  const release = useUnsavedChanges(form.formState.isDirty);

  const openPartner = ({ id }: Pick<IPartner, 'id'>): void => {
    release();
    void navigate(getPartnerPath(id));
  };
  const flow = useCreatePartnerFlow({
    onCreated: openPartner,
    onUsedExisting: openPartner,
    onFieldError: (error) => {
      setPartnerServerError(form, error);
    },
  });
  const { choice, supplement } = flow;

  return (
    <>
      <PartnerForm
        cancelTo={PARTNERS_PATH}
        errorText={flow.error ? t(getErrorTextKey(flow.error), { ns: 'common' }) : undefined}
        form={form}
        isSaving={flow.isSaving}
        onSubmit={flow.save}
      />
      {flow.duplicates ? (
        <DuplicatePartnerDialog
          error={choice.existingError}
          isBusy={choice.isAddingAlias}
          onCreateNew={choice.createNew}
          onDismiss={flow.dismissDuplicates}
          onUseExisting={choice.chooseExisting}
          suggestions={flow.duplicates.suggestions}
          typedName={flow.duplicates.input.name}
        />
      ) : null}
      {/* QT-22 d and g, asked over the dialog, which stays under them. */}
      {choice.prompt ? (
        <PartnerConfirmDialog
          cancelLabel={t('form.cancel')}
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
