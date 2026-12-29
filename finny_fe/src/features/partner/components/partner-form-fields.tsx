import { useId } from 'react';

import {
  EPartnerKind,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_EMAIL_MAX_LENGTH,
  PARTNER_GROUPS_MAX,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_NOTE_MAX_LENGTH,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_SHORT_NAME_MAX_LENGTH,
} from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { usePartnerFieldState } from '../use-partner-field-state';
import { PartnerCodeField } from './partner-code-field';
import { PartnerCreditDaysField } from './partner-credit-days-field';
import { PartnerFlagFields } from './partner-flag-fields';
import styles from './partner-form.module.css';
import { PartnerGroupsField } from './partner-groups-field';
import { PartnerInternalCompanyField } from './partner-internal-company-field';
import { PartnerReasonField } from './partner-reason-field';
import { PartnerTaxFields } from './partner-tax-fields';
import { PartnerTextField } from './partner-text-field';

import type { IPartner } from '@finny/shared';

import type { TPartnerFormApi } from '../use-partner-form';
import type { IPartnerNumberReveal } from '../use-partner-number-reveal';

/** What the form of a saved partner has that the form of a new one has not. */
export interface IPartnerFormEditing {
  /** The partner the form was filled from. */
  saved: IPartner;
  /** Its "Hiện" (QT-34 c). */
  reveal: IPartnerNumberReveal;
  /** An entry in the books names it: some changes take a reason (QT-26 a). */
  isInBooks: boolean;
}

interface IPartnerFormFieldsProps {
  form: TPartnerFormApi;
  /**
   * Left out for a new partner. The code of a saved one is locked: it changes only through an
   * approved code change (design 4.10).
   */
  editing?: IPartnerFormEditing;
}

/**
 * Fields of design 4.2, in the order of the design: the grid places them, so a field added
 * later takes its place without moving the others by hand.
 */
export const PartnerFormFields = ({ form, editing }: IPartnerFormFieldsProps) => {
  const { t } = useTranslation('partner');
  const id = useId();
  const { control, register } = form;
  const isInternal = useWatch({ control, name: 'isInternal' });
  const getFieldState = usePartnerFieldState(form);

  return (
    <div className={styles.fields}>
      <PartnerCodeField
        form={form}
        id={`${id}-code`}
        isLocked={editing !== undefined}
        {...getFieldState('code', PARTNER_CODE_MAX_LENGTH)}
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
        fieldClassName={styles.wide}
        id={`${id}-name`}
        label={t('field.name')}
        maxLength={PARTNER_NAME_MAX_LENGTH}
        {...getFieldState('name')}
        {...register('name')}
      />
      <PartnerTextField
        autoComplete="off"
        id={`${id}-short-name`}
        label={t('field.shortName')}
        maxLength={PARTNER_SHORT_NAME_MAX_LENGTH}
        placeholder={t('form.shortNamePlaceholder')}
        {...getFieldState('shortName')}
        {...register('shortName')}
      />
      <PartnerTaxFields
        form={form}
        id={id}
        identityNo={getFieldState('identityNo')}
        mayLackTaxCode={editing?.saved.taxCode === null}
        reveal={editing?.reveal}
        taxCode={getFieldState('taxCode')}
        taxCodeHint={t('form.taxCodeHint')}
      />
      <PartnerFlagFields form={form} id={id} roles={getFieldState('isCustomer')} />
      {isInternal ? (
        <PartnerInternalCompanyField
          form={form}
          id={`${id}-internal-company`}
          {...getFieldState('internalCompanyId')}
        />
      ) : null}
      {editing?.isInBooks ? (
        <PartnerReasonField
          form={form}
          id={`${id}-reason`}
          saved={editing.saved}
          {...getFieldState('reason')}
        />
      ) : null}
      <PartnerTextField
        autoComplete="off"
        fieldClassName={styles.wide}
        id={`${id}-address`}
        label={t('field.address')}
        maxLength={PARTNER_ADDRESS_MAX_LENGTH}
        placeholder={t('form.addressPlaceholder')}
        {...getFieldState('address')}
        {...register('address')}
      />
      <PartnerTextField
        autoComplete="off"
        id={`${id}-email`}
        inputMode="email"
        label={t('field.email')}
        maxLength={PARTNER_EMAIL_MAX_LENGTH}
        placeholder={t('form.emailPlaceholder')}
        type="email"
        {...getFieldState('email')}
        {...register('email')}
      />
      <PartnerTextField
        autoComplete="off"
        id={`${id}-phone`}
        inputMode="tel"
        label={t('field.phone')}
        maxLength={PARTNER_PHONE_MAX_LENGTH}
        placeholder={t('form.phonePlaceholder')}
        type="tel"
        {...getFieldState('phone')}
        {...register('phone')}
      />
      <PartnerTextField
        autoComplete="off"
        id={`${id}-contact-name`}
        label={t('field.contactName')}
        maxLength={PARTNER_CONTACT_NAME_MAX_LENGTH}
        placeholder={t('form.contactNamePlaceholder')}
        {...getFieldState('contactName')}
        {...register('contactName')}
      />
      <PartnerCreditDaysField
        control={control}
        id={`${id}-credit-days`}
        payable={getFieldState('payableCreditDays', PARTNER_CREDIT_DAYS_MAX)}
        receivable={getFieldState('receivableCreditDays', PARTNER_CREDIT_DAYS_MAX)}
      />
      <PartnerGroupsField
        form={form}
        id={`${id}-groups`}
        {...getFieldState('groups', PARTNER_GROUPS_MAX)}
      />
      <PartnerTextField
        autoComplete="off"
        fieldClassName={styles.wide}
        id={`${id}-note`}
        label={t('field.note')}
        maxLength={PARTNER_NOTE_MAX_LENGTH}
        placeholder={t('form.notePlaceholder')}
        {...getFieldState('note')}
        {...register('note')}
      />
    </div>
  );
};
