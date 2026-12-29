import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError } from '@mindra-ui';

import { PartnerCheckField } from './partner-check-field';
import styles from './partner-form.module.css';

import type { IPartnerFieldState } from '../partner-form-errors';
import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerFlagFieldsProps {
  form: TPartnerFormApi;
  /** Prefix of the ids of the checkboxes. */
  id: string;
  roles: IPartnerFieldState;
}

/**
 * Row 4 of design 4.2, three groups of checkboxes: "Tư cách", "Nước ngoài" and "Công ty trong
 * nhóm" (table 4.2, fields 5 and 7 to 9). Side by side from a tablet up, stacked on a phone.
 */
export const PartnerFlagFields = ({ form, id, roles }: IPartnerFlagFieldsProps) => {
  const { t } = useTranslation('partner');
  const { register } = form;

  return (
    <div className={cn(styles.checks, styles.wide)}>
      <Field
        aria-labelledby={`${id}-roles`}
        className={styles.checkGroup}
        data-invalid={roles.isInvalid}
      >
        <span
          className={cn(styles.groupTitle, styles.required, 'mindra-text-sm-medium')}
          id={`${id}-roles`}
        >
          {t('field.roles')}
        </span>
        {/* One role is enough: either box clears the error the schema puts on the first. */}
        <PartnerCheckField
          aria-invalid={roles.isInvalid}
          id={`${id}-customer`}
          label={t('form.isCustomer')}
          {...register('isCustomer')}
        />
        <PartnerCheckField
          aria-invalid={roles.isInvalid}
          id={`${id}-supplier`}
          label={t('form.isSupplier')}
          {...register('isSupplier', { deps: ['isCustomer'] })}
        />
        <FieldError>{roles.error}</FieldError>
      </Field>
      <Field aria-labelledby={`${id}-foreign`} className={styles.checkGroup}>
        <span className={cn(styles.groupTitle, 'mindra-text-sm-medium')} id={`${id}-foreign`}>
          {t('field.isForeign')}
        </span>
        {/* Abroad, the tax code is neither required nor in the form of Vietnam (QT-04). */}
        <PartnerCheckField
          aria-describedby={`${id}-foreign-hint`}
          id={`${id}-is-foreign`}
          label={t('form.foreign')}
          {...register('isForeign', { deps: ['taxCode'] })}
        />
        <p className={cn(styles.checkHint, 'mindra-text-xs-regular')} id={`${id}-foreign-hint`}>
          {t('form.foreignHint')}
        </p>
      </Field>
      <Field aria-labelledby={`${id}-internal`} className={styles.checkGroup}>
        <span className={cn(styles.groupTitle, 'mindra-text-sm-medium')} id={`${id}-internal`}>
          {t('field.internalCompany')}
        </span>
        {/* Ticked, the company the partner stands for is picked under the row (QT-06). The error of
            that box goes with the box: left behind, it would keep the message of another one. */}
        <PartnerCheckField
          id={`${id}-is-internal`}
          label={t('form.internal')}
          {...register('isInternal', {
            onChange: () => {
              form.clearErrors('internalCompanyId');
            },
          })}
        />
      </Field>
    </div>
  );
};
