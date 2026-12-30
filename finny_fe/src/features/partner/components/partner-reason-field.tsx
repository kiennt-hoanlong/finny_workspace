import { PARTNER_UPDATE_REASON_MAX_LENGTH } from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { changesSavedIdentity } from '../schemas';
import styles from './partner-form.module.css';
import { PartnerTextField } from './partner-text-field';

import type { IPartner } from '@finny/shared';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerReasonFieldProps extends IPartnerFieldState {
  form: TPartnerFormApi;
  id: string;
  /** The partner the form was filled from, which an entry in the books names. */
  saved: IPartner;
}

/**
 * "Lý do" (table 4.2, field 17): there as long as the form changes what the books know the partner
 * by, its name, its type, "Nước ngoài" or its tax code (UC 4.2 S3a, S3b). The change taken back, the
 * box goes.
 */
export const PartnerReasonField = ({ form, id, saved, ...state }: IPartnerReasonFieldProps) => {
  const { t } = useTranslation('partner');
  const { control, register } = form;
  const [name, kind, isForeign, taxCode] = useWatch({
    control,
    name: ['name', 'kind', 'isForeign', 'taxCode'],
  });
  if (!changesSavedIdentity(saved, { name, kind, isForeign, taxCode })) return null;

  return (
    <PartnerTextField
      isRequired
      autoComplete="off"
      fieldClassName={styles.wide}
      id={id}
      label={t('reason.label')}
      maxLength={PARTNER_UPDATE_REASON_MAX_LENGTH}
      placeholder={t('form.reasonPlaceholder')}
      {...state}
      {...register('reason')}
    />
  );
};
