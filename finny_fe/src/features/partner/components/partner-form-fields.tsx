import { useId } from 'react';

import {
  EPartnerKind,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_SHORT_NAME_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
} from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { PartnerCheckField } from './partner-check-field';
import { PartnerCreditDaysField } from './partner-credit-days-field';
import styles from './partner-form.module.css';
import { PartnerTextField } from './partner-text-field';

import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerFormFieldsProps {
  form: TPartnerFormApi;
  /** The code of a saved partner changes only through an approved code change (design 4.10). */
  isCodeLocked: boolean;
}

/**
 * Fields of design 4.2, in the order of the design: the grid places them, so a field added
 * later takes its place without moving the others by hand.
 */
export const PartnerFormFields = ({ form, isCodeLocked }: IPartnerFormFieldsProps) => {
  const { t } = useTranslation(['partner', 'common']);
  const id = useId();
  const {
    control,
    register,
    formState: { errors },
  } = form;
  const kind = useWatch({ control, name: 'kind' });

  /** Messages of the schema are i18n keys; `max` fills the limit a message names. */
  const getErrorText = (message?: string, max?: number): string | undefined =>
    message ? t(message, { max }) : undefined;

  return (
    <div className={styles.fields}>
      <PartnerTextField
        autoComplete="off"
        disabled={isCodeLocked}
        error={getErrorText(errors.code?.message)}
        id={`${id}-code`}
        isRequired={!isCodeLocked}
        label={t('field.code')}
        maxLength={PARTNER_CODE_MAX_LENGTH}
        hint={
          isCodeLocked
            ? t('form.codeLockedHint')
            : t('form.codeHint', { max: PARTNER_CODE_MAX_LENGTH })
        }
        {...register('code')}
      />
      <Field>
        <FieldLabel className={styles.required} htmlFor={`${id}-kind`}>
          {t('field.kind')}
        </FieldLabel>
        {/* An individual may have no tax code: the tax code is checked again with the type. */}
        <Select
          className={styles.select}
          id={`${id}-kind`}
          {...register('kind', { deps: ['taxCode'] })}
        >
          {Object.values(EPartnerKind).map((value) => (
            <SelectOption key={value} value={value}>
              {t(`kind.${value}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <PartnerTextField
        isRequired
        autoComplete="off"
        error={getErrorText(errors.name?.message)}
        fieldClassName={styles.wide}
        id={`${id}-name`}
        label={t('field.name')}
        maxLength={PARTNER_NAME_MAX_LENGTH}
        {...register('name')}
      />
      <PartnerTextField
        autoComplete="off"
        error={getErrorText(errors.shortName?.message)}
        id={`${id}-short-name`}
        label={t('field.shortName')}
        maxLength={PARTNER_SHORT_NAME_MAX_LENGTH}
        placeholder={t('form.shortNamePlaceholder')}
        {...register('shortName')}
      />
      <PartnerTextField
        autoComplete="off"
        error={getErrorText(errors.taxCode?.message)}
        hint={t('form.taxCodeHint')}
        id={`${id}-tax-code`}
        isRequired={kind === EPartnerKind.Organization}
        label={t('field.taxCode')}
        maxLength={PARTNER_TAX_CODE_MAX_LENGTH}
        {...register('taxCode')}
      />
      <div className={cn(styles.checks, styles.wide)}>
        <Field
          aria-labelledby={`${id}-roles`}
          className={styles.checkGroup}
          data-invalid={Boolean(errors.isCustomer)}
        >
          <span
            className={cn(styles.groupTitle, styles.required, 'mindra-text-sm-medium')}
            id={`${id}-roles`}
          >
            {t('field.roles')}
          </span>
          {/* One role is enough: either box clears the error the schema puts on the first. */}
          <PartnerCheckField
            id={`${id}-customer`}
            label={t('form.isCustomer')}
            {...register('isCustomer')}
          />
          <PartnerCheckField
            id={`${id}-supplier`}
            label={t('form.isSupplier')}
            {...register('isSupplier', { deps: ['isCustomer'] })}
          />
          <FieldError>{getErrorText(errors.isCustomer?.message)}</FieldError>
        </Field>
      </div>
      <PartnerTextField
        autoComplete="off"
        error={getErrorText(errors.address?.message)}
        fieldClassName={styles.wide}
        id={`${id}-address`}
        label={t('field.address')}
        maxLength={PARTNER_ADDRESS_MAX_LENGTH}
        placeholder={t('form.addressPlaceholder')}
        {...register('address')}
      />
      <PartnerTextField
        autoComplete="off"
        error={getErrorText(errors.email?.message)}
        id={`${id}-email`}
        inputMode="email"
        label={t('field.email')}
        placeholder={t('form.emailPlaceholder')}
        type="email"
        {...register('email')}
      />
      <PartnerTextField
        autoComplete="off"
        error={getErrorText(errors.phone?.message)}
        id={`${id}-phone`}
        inputMode="tel"
        label={t('field.phone')}
        maxLength={PARTNER_PHONE_MAX_LENGTH}
        placeholder={t('form.phonePlaceholder')}
        type="tel"
        {...register('phone')}
      />
      <PartnerTextField
        autoComplete="off"
        error={getErrorText(errors.contactName?.message)}
        id={`${id}-contact-name`}
        label={t('field.contactName')}
        maxLength={PARTNER_CONTACT_NAME_MAX_LENGTH}
        placeholder={t('form.contactNamePlaceholder')}
        {...register('contactName')}
      />
      <PartnerCreditDaysField
        control={control}
        id={`${id}-credit-days`}
        error={getErrorText(
          errors.receivableCreditDays?.message ?? errors.payableCreditDays?.message,
          PARTNER_CREDIT_DAYS_MAX,
        )}
      />
    </div>
  );
};
