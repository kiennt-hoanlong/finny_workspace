import { useEffect } from 'react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getStandingRefusal, useFormLeave, useIsMounted } from '@/lib';

import { getPartnerPath, PARTNERS_PATH } from '../config';
import { getPartnerErrorText } from '../partner-error-text';
import { useCreatePartnerFlow } from '../use-create-partner-flow';
import { useCreatePartnerForm } from '../use-create-partner-form';
import { setPartnerServerError } from '../use-partner-form';
import { usePartnerToast } from '../use-partner-toast';
import { PartnerDuplicateQuestions } from './partner-duplicate-questions';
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
  const { setFocus } = form;
  const leaving = useFormLeave({
    isDirty: form.formState.isDirty,
    onClose: () => {
      void navigate(PARTNERS_PATH);
    },
  });

  // UC 4.2 step 2: the first box has the cursor as the form opens.
  useEffect(() => setFocus('code'), [setFocus]);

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
      <PartnerDuplicateQuestions flow={flow} />
    </>
  );
};
