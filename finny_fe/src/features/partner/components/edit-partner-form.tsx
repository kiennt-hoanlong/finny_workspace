import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getStandingRefusal, hasErrorCode, useFormLeave, useIsMounted } from '@/lib';

import { getPartnerPath } from '../config';
import { toUpdatePartnerInput } from '../format';
import { useUpdatePartnerMutation } from '../hooks';
import { getPartnerErrorText } from '../partner-error-text';
import {
  isPartnerFieldError,
  setPartnerServerError,
  submitPartnerForm,
  usePartnerForm,
} from '../use-partner-form';
import { usePartnerNumberReveal } from '../use-partner-number-reveal';
import { usePartnerToast } from '../use-partner-toast';
import { PartnerForm } from './partner-form';

import type { IPartner } from '@finny/shared';

import type { TPartnerFormInput } from '../schemas';

interface IEditPartnerFormProps {
  partner: IPartner;
}

/**
 * "Sửa đối tác": the form of design 4.2 filled with a saved partner (the design draws no edit
 * screen). The code is locked; saving or "Hủy" goes back to the partner. A save over someone
 * else's newer one is refused (409), and the form stays as it was typed.
 */
export const EditPartnerForm = ({ partner }: IEditPartnerFormProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const navigate = useNavigate();
  const toast = usePartnerToast();
  const isMounted = useIsMounted();
  // The form edits the partner as it was when the form was filled, not the copy the page holds:
  // a read in the background (the tab coming back into focus) must move neither the version the
  // save is checked against nor the masks the number boxes are compared with.
  const [filledFrom] = useState(partner);
  const form = usePartnerForm({ partner: filledFrom });
  const reveal = usePartnerNumberReveal(filledFrom);
  const openPartner = (): void => {
    void navigate(getPartnerPath(partner.id));
  };
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose: openPartner });
  const { mutate, isPending, error } = useUpdatePartnerMutation((saved) => {
    toast.showSaved(saved);
    if (!isMounted()) return;
    leaving.release();
    openPartner();
  });
  // One "Lưu" tells one thing: what an earlier one failed on goes once the form refuses a later one.
  const refusal = getStandingRefusal(form.formState, error);

  const handleSave = (input: TPartnerFormInput): void => {
    mutate(
      { id: partner.id, input: toUpdatePartnerInput(input, filledFrom) },
      {
        onError: (saveError) => {
          setPartnerServerError(form, saveError);
        },
      },
    );
  };

  const getSaveErrorText = (): string | undefined => {
    // A refusal of one box is shown at the box.
    if (!refusal || isPartnerFieldError(refusal)) return undefined;
    // UC 4.2 S3a: about three boxes at once, so said once, by the buttons.
    if (hasErrorCode(refusal, EApiErrorCode.PartnerIdentityLocked)) {
      return t('form.error.identityLocked');
    }
    return getPartnerErrorText(refusal, 'save', t, tCommon);
  };

  return (
    <PartnerForm
      editing={{ reveal, mayLackTaxCode: filledFrom.taxCode === null }}
      errorText={getSaveErrorText()}
      form={form}
      isSaving={isPending}
      leaving={leaving}
      onSubmit={() => {
        submitPartnerForm(form, handleSave);
      }}
    />
  );
};
