import { EXPENSE_ITEM_CODE_MAX_LENGTH, EXPENSE_ITEM_CODE_PATTERN } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { filterTypedCode } from '@/lib';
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
          filterTypedCode(event, EXPENSE_ITEM_CODE_PATTERN);
          void codeField.onChange(event);
        }}
      />
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};
