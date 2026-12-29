import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getStandingRefusal, useFormLeave, useIsMounted } from '@/lib';

import { getPartnerPath, PARTNERS_PATH } from '../config';
import { getPartnerErrorText } from '../partner-error-text';
import { useCreatePartnerFlow } from '../use-create-partner-flow';
import { useCreatePartnerForm } from '../use-create-partner-form';
import { setPartnerServerError } from '../use-partner-form';
import { usePartnerToast } from '../use-partner-toast';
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
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const navigate = useNavigate();
  const toast = usePartnerToast();
  const isMounted = useIsMounted();
  const { form, submit, isCheckingCode } = useCreatePartnerForm();
  const leaving = useFormLeave({
    isDirty: form.formState.isDirty,
    onClose: () => {
      void navigate(PARTNERS_PATH);
    },
  });

  const openPartner = ({ id }: Pick<IPartner, 'id'>): void => {
    leaving.release();
    void navigate(getPartnerPath(id));
  };
  const flow = useCreatePartnerFlow({
    onCreated: (saved) => {
      toast.showCreated(saved);
      if (isMounted()) openPartner(saved);
    },
    onUsedExisting: openPartner,
    onFieldError: (error) => {
      setPartnerServerError(form, error);
    },
  });
  const { choice, supplement } = flow;
  // One "Lưu" tells one thing: what an earlier one failed on goes once "Lưu" is pressed again.
  const saveError = isCheckingCode ? null : getStandingRefusal(form.formState, flow.error);

  return (
    <>
      <PartnerForm
        errorText={saveError ? getPartnerErrorText(saveError, 'save', t, tCommon) : undefined}
        form={form}
        isSaving={isCheckingCode || flow.isSaving}
        leaving={leaving}
        onSubmit={() => {
          submit(flow.save);
        }}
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
