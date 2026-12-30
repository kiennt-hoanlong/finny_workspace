import { useState } from 'react';

import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getStandingRefusal, useFormLeave, useIsMounted } from '@/lib';

import { findRoleInUseText } from '../balance-format';
import { getPartnerPath } from '../config';
import { toUpdatePartnerInput } from '../format';
import { useUpdatePartnerMutation } from '../hooks';
import { getPartnerErrorText } from '../partner-error-text';
import { usePartnerUsageQuery } from '../use-partner-details';
import {
  isPartnerFieldError,
  isPartnerReasonAsked,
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
  const { data: usage } = usePartnerUsageQuery(partner.id);
  // Asked by the backend instead, when that read failed or an entry was posted since.
  const [isReasonAsked, setIsReasonAsked] = useState(false);
  const isInBooks = isReasonAsked || usage?.hasPostedEntry === true;
  const form = usePartnerForm({ partner: filledFrom, isInBooks });
  const reveal = usePartnerNumberReveal(filledFrom);
  const openPartner = (): void => {
    void navigate(getPartnerPath(partner.id));
  };
  // A reason left in its box, gone with the change it was for, is not something to lose.
  const isDirty = Object.keys(form.formState.dirtyFields).some((field) => field !== 'reason');
  const leaving = useFormLeave({ isDirty, onClose: openPartner });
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
          if (isPartnerReasonAsked(saveError)) {
            // The box has to stand in the form to take the refusal and the focus.
            flushSync(() => {
              setIsReasonAsked(true);
            });
          }
          setPartnerServerError(form, saveError);
        },
      },
    );
  };

  const getSaveErrorText = (): string | undefined => {
    // A refusal of one box is shown at the box.
    if (!refusal || isPartnerFieldError(refusal)) return undefined;
    return findRoleInUseText(refusal, t) ?? getPartnerErrorText(refusal, 'save', t, tCommon);
  };

  return (
    <PartnerForm
      editing={{ saved: filledFrom, reveal, isInBooks }}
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
