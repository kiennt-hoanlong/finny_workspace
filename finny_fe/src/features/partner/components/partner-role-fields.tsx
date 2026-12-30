import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError } from '@mindra-ui';

import { PartnerCheckField } from './partner-check-field';
import styles from './partner-form.module.css';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerRoleFieldsProps extends IPartnerFieldState {
  form: TPartnerFormApi;
  /** Prefix of the ids of the checkboxes. */
  id: string;
}

/** "Tư cách" (table 4.2, fields 7 and 8): a customer, a supplier or both. */
export const PartnerRoleFields = ({ form, id, isInvalid, error }: IPartnerRoleFieldsProps) => {
  const { t } = useTranslation('partner');
  const { register } = form;

  return (
    <Field aria-labelledby={`${id}-roles`} className={styles.checkGroup} data-invalid={isInvalid}>
      <span
        className={cn(styles.groupTitle, styles.required, 'mindra-text-sm-medium')}
        id={`${id}-roles`}
      >
        {t('field.roles')}
      </span>
      {/* One role is enough: either box clears the error the schema puts on the first. */}
      <PartnerCheckField
        aria-invalid={isInvalid}
        id={`${id}-customer`}
        label={t('form.isCustomer')}
        {...register('isCustomer')}
      />
      <PartnerCheckField
        aria-invalid={isInvalid}
        id={`${id}-supplier`}
        label={t('form.isSupplier')}
        {...register('isSupplier', { deps: ['isCustomer'] })}
      />
      <FieldError>{error}</FieldError>
    </Field>
  );
};
