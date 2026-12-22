import {
  EDefaultAccountScope,
  EEntrySide,
  ENTRY_LINE_ROLES,
  ETransactionKind,
} from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, Input, Select, SelectOption } from '@mindra-ui';

import { getAccountChoices } from '../default-account-view';
import styles from './default-account.module.css';

import type { IAccountView, IVoucherType } from '@finny/shared';

import type { IDefaultAccountChoice } from '../default-account-view';
import type { TDefaultAccountForm } from '../use-default-account-form';

interface IDefaultAccountFormFieldsProps {
  form: TDefaultAccountForm;
  companyName: string;
  voucherTypes: Pick<IVoucherType, 'id' | 'name'>[];
  accounts: Pick<IAccountView, 'id' | 'code' | 'name' | 'isOwn' | 'status'>[];
  keptAccount: IDefaultAccountChoice | null;
  /** The sentence of a refused "Lưu" that belongs to a field, already in words. */
  serverErrorOf: (field: 'voucherTypeId' | 'lineRole' | 'side' | 'accountId') => string | null;
}

const isScope = (value: string): value is EDefaultAccountScope =>
  Object.values(EDefaultAccountScope).some((scope) => scope === value);

/** Bảng 4.12: the fields of a row, in the order of Figma 383:1013. */
export const DefaultAccountFormFields = ({
  form,
  companyName,
  voucherTypes,
  accounts,
  keptAccount,
  serverErrorOf,
}: IDefaultAccountFormFieldsProps) => {
  const { t } = useTranslation('defaultAccount');
  const { errors } = form.formState;
  const scope = useWatch({ control: form.control, name: 'scope' });
  const choices = getAccountChoices(accounts, scope, keptAccount);
  const errorOf = (field: 'voucherTypeId' | 'lineRole' | 'side' | 'accountId') => {
    const message = errors[field]?.message;
    return message ? t(message) : serverErrorOf(field);
  };
  const scopeField = form.register('scope');
  const isCompany = scope === EDefaultAccountScope.Company;

  // QT-04, R37: an account the new scope may not take is cleared, not sent.
  const handleScope = (value: string): void => {
    if (!isScope(value)) return;
    const nextChoices = getAccountChoices(accounts, value, keptAccount);
    const accountId = form.getValues('accountId');
    if (!nextChoices.some(({ id }) => id === accountId)) {
      form.setValue('accountId', '', { shouldDirty: true });
    }
  };

  const renderError = (field: 'voucherTypeId' | 'lineRole' | 'side' | 'accountId') => {
    const text = errorOf(field);
    return text ? <FieldError>{text}</FieldError> : null;
  };

  return (
    <div className={styles.formFields}>
      <Field className={styles.wide}>
        <FieldLabel className={styles.required} htmlFor="default-account-scope">
          {t('field.scope')}
        </FieldLabel>
        <Select
          id="default-account-scope"
          {...scopeField}
          onChange={(event) => {
            void scopeField.onChange(event);
            handleScope(event.target.value);
          }}
        >
          {Object.values(EDefaultAccountScope).map((value) => (
            <SelectOption key={value} value={value}>
              {t(`scope.${value}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      {isCompany ? (
        <Field className={styles.wide}>
          <FieldLabel className={styles.required} htmlFor="default-account-company">
            {t('field.company')}
          </FieldLabel>
          <Input
            readOnly
            className={styles.readOnly}
            id="default-account-company"
            value={companyName}
          />
        </Field>
      ) : null}
      <Field data-invalid={Boolean(errorOf('voucherTypeId'))}>
        <FieldLabel htmlFor="default-account-voucher-type">{t('field.voucherType')}</FieldLabel>
        <Select id="default-account-voucher-type" {...form.register('voucherTypeId')}>
          <SelectOption value="">{t('field.anyVoucherType')}</SelectOption>
          {voucherTypes.map(({ id, name }) => (
            <SelectOption key={id} value={id}>
              {name}
            </SelectOption>
          ))}
        </Select>
        {renderError('voucherTypeId')}
      </Field>
      <Field>
        <FieldLabel htmlFor="default-account-transaction-kind">
          {t('field.transactionKind')}
        </FieldLabel>
        <Select id="default-account-transaction-kind" {...form.register('transactionKind')}>
          <SelectOption value="">{t('field.anyTransactionKind')}</SelectOption>
          {Object.values(ETransactionKind).map((kind) => (
            <SelectOption key={kind} value={kind}>
              {t(`transactionKind.${kind}`)}
            </SelectOption>
          ))}
        </Select>
        <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('field.blankHint')}</p>
      </Field>
      <Field data-invalid={Boolean(errorOf('lineRole'))}>
        <FieldLabel className={styles.required} htmlFor="default-account-line-role">
          {t('field.lineRole')}
        </FieldLabel>
        <Select id="default-account-line-role" {...form.register('lineRole')}>
          <SelectOption value="">{t('field.lineRolePlaceholder')}</SelectOption>
          {ENTRY_LINE_ROLES.map((role) => (
            <SelectOption key={role} value={role}>
              {t(`lineRole.${role}`)}
            </SelectOption>
          ))}
        </Select>
        {renderError('lineRole')}
      </Field>
      <Field data-invalid={Boolean(errorOf('side'))}>
        <FieldLabel className={styles.required} htmlFor="default-account-side">
          {t('field.side')}
        </FieldLabel>
        <Select id="default-account-side" {...form.register('side')}>
          <SelectOption value="">{t('field.sidePlaceholder')}</SelectOption>
          {Object.values(EEntrySide).map((side) => (
            <SelectOption key={side} value={side}>
              {t(`side.${side}`)}
            </SelectOption>
          ))}
        </Select>
        {renderError('side')}
      </Field>
      <Field className={styles.wide} data-invalid={Boolean(errorOf('accountId'))}>
        <FieldLabel className={styles.required} htmlFor="default-account-account">
          {t('field.account')}
        </FieldLabel>
        <Select id="default-account-account" {...form.register('accountId')}>
          <SelectOption value="">{t('field.accountPlaceholder')}</SelectOption>
          {choices.map(({ id, code, name }) => (
            <SelectOption key={id} value={id}>
              {t('field.accountChoice', { code, name })}
            </SelectOption>
          ))}
        </Select>
        {renderError('accountId')}
        <p className={cn(styles.hint, 'mindra-text-xs-regular')}>
          {isCompany
            ? t('field.accountCompanyHint', { company: companyName })
            : t('field.accountSharedHint')}
        </p>
      </Field>
    </div>
  );
};
