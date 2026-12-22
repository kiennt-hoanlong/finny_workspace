import { EDocumentRequiredAt, EXPENSE_ITEM_DOCUMENT_MAX_ORDER } from '@finny/shared';
import { Controller, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Checkbox,
  cn,
  FieldError,
  GridCell,
  GridRow,
  Input,
  NumberInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import { DOCUMENT_NAME_TAKEN_KEY } from '../schemas';
import styles from './expense-item.module.css';

import type { ISaveExpenseItemInput } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { IExpenseItemFormValues } from '../schemas';

interface IExpenseItemDocumentRowProps {
  form: UseFormReturn<IExpenseItemFormValues, unknown, ISaveExpenseItemInput>;
  index: number;
  onRemove: () => void;
}

/** One document of Bảng 4.8b. "Cần có lúc" is for a required document only (dòng 4). */
export const ExpenseItemDocumentRow = ({ form, index, onRemove }: IExpenseItemDocumentRowProps) => {
  const { t } = useTranslation('expenseItem');
  const isRequired = useWatch({ control: form.control, name: `documents.${index}.isRequired` });
  const errors = form.formState.errors.documents?.[index];
  const nameError = errors?.name?.message;
  const orderError = errors?.sortOrder?.message;

  return (
    <GridRow>
      <GridCell className={styles.documentCell}>
        <Input
          aria-invalid={Boolean(nameError)}
          aria-label={t('field.documentName')}
          {...form.register(`documents.${index}.name`)}
        />
        <FieldError>
          {nameError && nameError !== DOCUMENT_NAME_TAKEN_KEY ? t(nameError) : undefined}
        </FieldError>
      </GridCell>
      <GridCell className={styles.documentCell}>
        <label className={styles.documentCheck}>
          <Checkbox
            aria-label={t('field.documentRequired')}
            {...form.register(`documents.${index}.isRequired`)}
          />
          {isRequired ? t('yes') : t('no')}
        </label>
      </GridCell>
      <GridCell className={cn(styles.documentCell, styles.documentWhen)}>
        <Select
          aria-label={t('field.requiredAt')}
          className={styles.select}
          disabled={!isRequired}
          {...form.register(`documents.${index}.requiredAt`)}
        >
          {Object.values(EDocumentRequiredAt).map((value) => (
            <SelectOption key={value} value={value}>
              {t(`requiredAt.${value}`)}
            </SelectOption>
          ))}
        </Select>
      </GridCell>
      <GridCell className={styles.documentCell} type="number">
        <Controller
          control={form.control}
          name={`documents.${index}.sortOrder`}
          render={({ field }) => (
            <NumberInput
              ref={field.ref}
              aria-invalid={Boolean(orderError)}
              aria-label={t('field.sortOrder')}
              className={styles.documentOrder}
              maxLength={String(EXPENSE_ITEM_DOCUMENT_MAX_ORDER).length}
              onBlur={field.onBlur}
              onValueChange={field.onChange}
              value={field.value}
            />
          )}
        />
        <FieldError>{orderError ? t(orderError) : undefined}</FieldError>
      </GridCell>
      <GridCell className={styles.documentCell} type="actions">
        <Button onClick={onRemove} size="sm" type="button" variant="link">
          {t('action.removeDocument')}
        </Button>
      </GridCell>
    </GridRow>
  );
};
