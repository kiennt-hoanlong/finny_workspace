import {
  EDocumentRequiredAt,
  EXPENSE_ITEM_DOCUMENT_MAX_ORDER,
  EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH,
} from '@finny/shared';
import { Controller, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Checkbox,
  cn,
  FieldError,
  GridCell,
  GridRow,
  LimitedInput,
  NumberInput,
  Select,
  SelectOption,
  usePasteCut,
} from '@mindra-ui';

import { DOCUMENT_NAME_TAKEN_KEY } from '../schemas';
import styles from './expense-item.module.css';

import type { ISaveExpenseItemInput } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { IExpenseItemFormValues } from '../schemas';

const ORDER_DIGITS = String(EXPENSE_ITEM_DOCUMENT_MAX_ORDER).length;

interface IExpenseItemDocumentRowProps {
  form: UseFormReturn<IExpenseItemFormValues, unknown, ISaveExpenseItemInput>;
  index: number;
  onRemove: () => void;
}

/** One document of Bảng 4.8b. "Cần có lúc" is for a required document only (dòng 4). */
export const ExpenseItemDocumentRow = ({ form, index, onRemove }: IExpenseItemDocumentRowProps) => {
  const { t } = useTranslation('expenseItem');
  const { t: tCommon } = useTranslation('common');
  const isRequired = useWatch({ control: form.control, name: `documents.${index}.isRequired` });
  const errors = form.formState.errors.documents?.[index];
  const nameError = errors?.name?.message;
  const { isCut, handlePaste, handleChange } = usePasteCut();
  const orderError = errors?.sortOrder?.message;

  return (
    <GridRow>
      <GridCell className={styles.documentCell}>
        <LimitedInput
          aria-invalid={Boolean(nameError)}
          aria-label={t('field.documentName')}
          maxLength={EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH}
          cutNote={tCommon('input.cut', {
            field: t('field.documentName'),
            max: EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH,
          })}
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
              maxLength={ORDER_DIGITS}
              onBlur={field.onBlur}
              onPaste={handlePaste}
              value={field.value}
              onValueChange={(order) => {
                handleChange();
                field.onChange(order);
              }}
            />
          )}
        />
        {isCut ? (
          <p className={cn(styles.cutNote, 'mindra-text-sm-regular')} role="status">
            {tCommon('input.cut', { field: t('field.sortOrder'), max: ORDER_DIGITS })}
          </p>
        ) : null}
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
