import { PARTNER_PAYABLE_ACCOUNT_PATTERN, PARTNER_RECEIVABLE_ACCOUNT_PATTERN } from '@finny/shared';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, Lookup } from '@mindra-ui';

import { holdEnterOfOpenList } from '../lookup-enter';
import { composeSettingAccountOptions } from '../setting-accounts';

import type { ICodedRef } from '@finny/shared';

import type { TPartnerCompanySettingFormApi } from '../use-partner-company-settings';

/** The accounts of the company, as far as they are read. */
export interface ISettingAccountList {
  accounts: ICodedRef[];
  isPending: boolean;
  isError: boolean;
}

const BOXES = {
  receivableAccountCode: {
    pattern: PARTNER_RECEIVABLE_ACCOUNT_PATTERN,
    label: 'companySetting.field.receivableAccount',
    placeholder: 'companySetting.placeholder.receivable',
  },
  payableAccountCode: {
    pattern: PARTNER_PAYABLE_ACCOUNT_PATTERN,
    label: 'companySetting.field.payableAccount',
    placeholder: 'companySetting.placeholder.payable',
  },
} as const;

interface IPartnerSettingAccountFieldProps {
  form: TPartnerCompanySettingFormApi;
  name: keyof typeof BOXES;
  id: string;
  list: ISettingAccountList;
}

/**
 * "Tài khoản phải thu", "Tài khoản phải trả" (Bảng 4.7 fields 2 and 3): any account of the company,
 * those the box takes first; "Lưu" says when another one was chosen (3a, 3b). Emptied, the box lets
 * go of its account: 131 or 331 applies again. The list is never waited for: a setting is saved
 * without touching its accounts.
 */
export const PartnerSettingAccountField = ({
  form,
  name,
  id,
  list: { accounts, isPending, isError },
}: IPartnerSettingAccountFieldProps) => {
  const { t } = useTranslation('partner');
  const { pattern, label, placeholder } = BOXES[name];
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control: form.control, name });
  const message = fieldState.error?.message;

  return (
    <Field data-invalid={Boolean(message)}>
      <FieldLabel htmlFor={id}>{t(label)}</FieldLabel>
      <Lookup
        ref={ref}
        aria-invalid={Boolean(message)}
        codeLabel={t('companySetting.accounts.code')}
        emptyText={t(isError ? 'companySetting.accounts.failed' : 'companySetting.accounts.empty')}
        id={id}
        inputMode="numeric"
        isLoading={isPending}
        loadingText={t('companySetting.accounts.loading')}
        name={name}
        nameLabel={t('companySetting.accounts.name')}
        onBlur={onBlur}
        onKeyDown={holdEnterOfOpenList}
        onValueChange={(next) => onChange(next ?? '')}
        placeholder={t(placeholder)}
        value={value === '' ? null : value}
        onQueryChange={(text) => {
          if (text === '') onChange('');
        }}
        options={composeSettingAccountOptions({
          accounts,
          pattern,
          suggestedLabel: t('companySetting.accounts.suggested'),
          code: value,
        })}
      />
      <FieldError>{message ? t(message) : undefined}</FieldError>
    </Field>
  );
};
