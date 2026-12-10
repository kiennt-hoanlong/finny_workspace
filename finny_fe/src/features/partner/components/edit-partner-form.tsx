import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getErrorTextKey, hasErrorCode } from '@/lib';

import { getPartnerPath } from '../config';
import { toUpdatePartnerInput } from '../format';
import { useUpdatePartnerMutation } from '../hooks';
import { isPartnerFieldError, setPartnerServerError, usePartnerForm } from '../use-partner-form';
import { PartnerForm } from './partner-form';

import type { IPartner } from '@finny/shared';

import type { TPartnerFormInput } from '../schemas';

interface IEditPartnerFormProps {
  partner: IPartner;
}

/**
 * "Sửa đối tác": the form of design 4.2 filled with a saved partner (the design draws no edit
 * screen). The code is locked; saving or "Hủy" goes back to the partner.
 */
export const EditPartnerForm = ({ partner }: IEditPartnerFormProps) => {
  const { t } = useTranslation(['partner', 'common']);
  const navigate = useNavigate();
  const form = usePartnerForm(partner);
  const { mutate, isPending, error } = useUpdatePartnerMutation();
  const partnerPath = getPartnerPath(partner.id);

  const handleSave = (input: TPartnerFormInput): void => {
    mutate(
      { id: partner.id, input: toUpdatePartnerInput(input, partner) },
      {
        onSuccess: () => {
          void navigate(partnerPath);
        },
        onError: (saveError) => {
          setPartnerServerError(form, saveError);
        },
      },
    );
  };

  const getSaveErrorText = (): string | undefined => {
    // A refusal of one box is shown at the box.
    if (!error || isPartnerFieldError(error)) return undefined;
    if (hasErrorCode(error, EApiErrorCode.PartnerMerged)) return t('form.error.merged');
    return t(getErrorTextKey(error), { ns: 'common' });
  };

  return (
    <PartnerForm
      isCodeLocked
      cancelTo={partnerPath}
      errorText={getSaveErrorText()}
      form={form}
      isSaving={isPending}
      onSubmit={handleSave}
    />
  );
};
