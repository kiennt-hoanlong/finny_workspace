import {
  ACCOUNT_CODE_MAX_LENGTH,
  ACCOUNT_CODE_PATTERN,
  ACCOUNT_NAME_MAX_LENGTH,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { keepDigits } from '@/lib';
import { cn, Field, FieldError, FieldLabel, Input } from '@mindra-ui';

import { composePastedValue } from '../account-view';
import styles from './account.module.css';

import type { ClipboardEvent } from 'react';

import type { TAccountFormApi } from '../use-account-form';

type TTextField = 'code' | 'name' | 'nameEn';

/** The key of the sentence a paste leaves under the field, or `null` when it is fine. */
const getPasteErrorKey = (field: TTextField, value: string, isCut: boolean): string | null => {
  if (isCut) return `error.${field}TooLong`;
  // Spaces only are dropped and leave nothing to refuse.
  if (field === 'code' && value !== '' && !ACCOUNT_CODE_PATTERN.test(value)) {
    return 'error.codeDigits';
  }
  return null;
};

/**
 * Issue #7: typing stops at the limit (`maxLength`); a paste past it is cut and the field says so.
 * A code pasted with a letter keeps it and says so (câu 1); spaces around it, as Excel copies them,
 * are dropped as the backend does.
 */
const handlePaste =
  <TOutput,>(form: TAccountFormApi<TOutput>, field: TTextField, max: number) =>
  (event: ClipboardEvent<HTMLInputElement>): void => {
    const input = event.currentTarget;
    const text = event.clipboardData.getData('text');
    const { value, isCut } = composePastedValue({
      value: input.value,
      start: input.selectionStart ?? input.value.length,
      end: input.selectionEnd ?? input.value.length,
      pasted: field === 'code' ? text.trim() : text,
      max,
    });
    event.preventDefault();
    form.setValue(field, value, { shouldDirty: true });
    const errorKey = getPasteErrorKey(field, value, isCut);
    if (errorKey) form.setError(field, { message: errorKey });
    else form.clearErrors(field);
  };

interface IAccountTextFieldsProps<TOutput> {
  form: TAccountFormApi<TOutput>;
  /** "Sửa": the code is not changed here. */
  isEdit: boolean;
  /** 4b, already a sentence: the backend found the code taken. */
  codeRefusal: string | null;
}

/** Bảng 4.2 rows 3 to 5: the code, the name and the English name. */
export const AccountTextFields = <TOutput,>({
  form,
  isEdit,
  codeRefusal,
}: IAccountTextFieldsProps<TOutput>) => {
  const { t } = useTranslation('account');
  const { errors } = form.formState;
  const errorOf = (message: string | undefined) => (message ? t(message) : null);
  const codeError = errorOf(errors.code?.message) ?? codeRefusal;
  const keepCodeDigits = (text: string): void => {
    const digits = keepDigits(text);
    if (digits !== text) form.setValue('code', digits);
  };

  return (
    <>
      <Field data-invalid={Boolean(codeError)}>
        <FieldLabel className={styles.required} htmlFor="account-code">
          {t('field.code')}
        </FieldLabel>
        <Input
          aria-invalid={Boolean(codeError)}
          autoComplete="off"
          className={cn(isEdit && styles.readOnly)}
          id="account-code"
          inputMode="numeric"
          maxLength={ACCOUNT_CODE_MAX_LENGTH}
          onPaste={isEdit ? undefined : handlePaste(form, 'code', ACCOUNT_CODE_MAX_LENGTH)}
          readOnly={isEdit}
          {...form.register('code', { onChange: (event) => keepCodeDigits(event.target.value) })}
        />
        <FieldError>{codeError}</FieldError>
      </Field>
      <Field className={styles.wide} data-invalid={Boolean(errors.name)}>
        <FieldLabel className={styles.required} htmlFor="account-name">
          {t('field.name')}
        </FieldLabel>
        <Input
          aria-invalid={Boolean(errors.name)}
          autoComplete="off"
          id="account-name"
          maxLength={ACCOUNT_NAME_MAX_LENGTH}
          onPaste={handlePaste(form, 'name', ACCOUNT_NAME_MAX_LENGTH)}
          {...form.register('name')}
        />
        <FieldError>{errorOf(errors.name?.message)}</FieldError>
      </Field>
      <Field className={styles.wide} data-invalid={Boolean(errors.nameEn)}>
        <FieldLabel htmlFor="account-name-en">{t('field.nameEn')}</FieldLabel>
        <Input
          aria-invalid={Boolean(errors.nameEn)}
          autoComplete="off"
          id="account-name-en"
          maxLength={ACCOUNT_NAME_MAX_LENGTH}
          onPaste={handlePaste(form, 'nameEn', ACCOUNT_NAME_MAX_LENGTH)}
          {...form.register('nameEn')}
        />
        <FieldError>{errorOf(errors.nameEn?.message)}</FieldError>
      </Field>
    </>
  );
};
