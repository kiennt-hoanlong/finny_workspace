import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, Lookup } from '@mindra-ui';

import styles from './cash-source.module.css';

import type { ICashSourceOptions } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { ICashSourceFormValues } from '../schemas';

interface ICashSourceAccountFieldProps {
  form: UseFormReturn<ICashSourceFormValues>;
  options: ICashSourceOptions | null;
  errorText: string | undefined;
}

/**
 * "Tài khoản kế toán" of a new source (UC 4.16 bước 2): every postable account, 111 and 112 first
 * under "Gợi ý", the others by code; whether it fits is checked on "Lưu" (3b, 3i, 3j).
 */
export const CashSourceAccountField = ({
  form,
  options,
  errorText,
}: ICashSourceAccountFieldProps) => {
  const { t } = useTranslation('cashSource');
  const {
    field: { ref, name, value, onChange, onBlur },
  } = useController({ control: form.control, name: 'accountId' });
  const accounts = (options?.accounts ?? []).map((account) => ({
    value: account.id,
    code: account.code,
    name: account.name,
    group: account.isSuggested ? t('form.suggested') : undefined,
  }));

  return (
    <Field data-invalid={Boolean(errorText)}>
      <FieldLabel className={styles.required} htmlFor="cash-source-account">
        {t('field.account')}
      </FieldLabel>
      <Lookup
        ref={ref}
        aria-invalid={Boolean(errorText)}
        codeLabel={t('form.accountCode')}
        emptyText={t('form.noAccount')}
        id="cash-source-account"
        name={name}
        nameLabel={t('form.accountName')}
        onBlur={onBlur}
        onValueChange={(next) => onChange(next ?? '')}
        options={accounts}
        placeholder={t('field.accountPlaceholder')}
        value={value === '' ? null : value}
      />
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};
