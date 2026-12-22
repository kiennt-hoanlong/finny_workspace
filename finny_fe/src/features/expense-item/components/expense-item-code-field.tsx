import { useRef } from 'react';

import { EXPENSE_ITEM_CODE_MAX_LENGTH, EXPENSE_ITEM_CODE_PATTERN } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { stripTypedCode } from '@/lib';
import { cn, Field, FieldError, FieldLabel, Input } from '@mindra-ui';

import styles from './expense-item.module.css';

import type { ISaveExpenseItemInput } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { IExpenseItemFormValues } from '../schemas';

interface IExpenseItemCodeFieldProps {
  form: UseFormReturn<IExpenseItemFormValues, unknown, ISaveExpenseItemInput>;
  errorText: string | undefined;
  /** The code of a used item or of one Finny loads stays as it is (QT-02, issue #41). */
  isLocked: boolean;
}

/** Bảng 4.8a dòng 1. */
export const ExpenseItemCodeField = ({ form, errorText, isLocked }: IExpenseItemCodeFieldProps) => {
  const { t } = useTranslation('expenseItem');
  const codeField = form.register('code');
  const isPasting = useRef(false);

  return (
    <Field data-invalid={Boolean(errorText)}>
      <FieldLabel className={styles.required} htmlFor="expense-code">
        {t('field.code')}
      </FieldLabel>
      <Input
        aria-invalid={Boolean(errorText)}
        className={cn(isLocked && styles.readOnly)}
        id="expense-code"
        maxLength={EXPENSE_ITEM_CODE_MAX_LENGTH}
        readOnly={isLocked}
        {...codeField}
        onChange={(event) => {
          // 2.3 dòng 15: typing drops what the rule refuses; a paste stays for "Lưu" to name.
          const { value } = event.target;
          const kept = isPasting.current ? value : stripTypedCode(value, EXPENSE_ITEM_CODE_PATTERN);
          isPasting.current = false;
          form.setValue('code', kept, {
            shouldDirty: true,
            shouldValidate: form.formState.isSubmitted,
          });
        }}
        onPaste={() => {
          isPasting.current = true;
        }}
      />
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};
