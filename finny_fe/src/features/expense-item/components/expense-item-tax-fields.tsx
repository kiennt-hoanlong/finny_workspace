import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ApprovalTextField } from '@/features/approval';
import { cn, Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import styles from './expense-item.module.css';

import type { ISaveExpenseItemInput } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { IExpenseItemFormValues } from '../schemas';

interface IExpenseItemTaxFieldsProps {
  form: UseFormReturn<IExpenseItemFormValues, unknown, ISaveExpenseItemInput>;
}

/**
 * Bảng 4.8a rows 8 to 10: legal basis and deduction condition, on several lines, and whether the
 * item is deductible, which renames the second box (QT-41 b).
 */
export const ExpenseItemTaxFields = ({ form }: IExpenseItemTaxFieldsProps) => {
  const { t } = useTranslation('expenseItem');
  const isDeductible = useWatch({ control: form.control, name: 'isDeductible' });
  const hint = (
    <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('field.activationHint')}</p>
  );

  return (
    <>
      <div className={cn(styles.wide, styles.withHint)}>
        <ApprovalTextField
          errorText={undefined}
          id="expense-legal-basis"
          label={t('field.legalBasis')}
          {...form.register('legalBasis')}
        />
        {hint}
      </div>
      <div className={cn(styles.wide, styles.withHint)}>
        <ApprovalTextField
          errorText={undefined}
          id="expense-deduction"
          label={isDeductible ? t('field.deductionCondition') : t('field.nonDeductibleReason')}
          {...form.register('deductionCondition')}
        />
        {hint}
      </div>
      <Field className={styles.wide}>
        <FieldLabel className={styles.required} htmlFor="expense-deductible">
          {t('field.isDeductible')}
        </FieldLabel>
        <Select
          className={styles.select}
          id="expense-deductible"
          value={isDeductible ? 'yes' : 'no'}
          onChange={(event) =>
            form.setValue('isDeductible', event.target.value === 'yes', { shouldDirty: true })
          }
        >
          <SelectOption value="yes">{t('yes')}</SelectOption>
          <SelectOption value="no">{t('no')}</SelectOption>
        </Select>
      </Field>
    </>
  );
};
