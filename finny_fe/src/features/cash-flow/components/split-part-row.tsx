import { useId } from 'react';

import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { cn, FieldError, GridCell, GridRow, NumberInput, Select } from '@mindra-ui';

import styles from './cash-flow.module.css';
import { indicatorOptions } from './indicator-options';

import type { TEditIndicatorForm } from '../use-edit-indicator';
import type { TIndicatorChoices } from '../use-indicator-choices';

interface ISplitPartRowProps {
  edit: TEditIndicatorForm;
  index: number;
  indicators: TIndicatorChoices;
  /** Not above 0 (4d): the sentence is under the table. */
  isAmountWrong: boolean;
}

/** A part of a split: its indicator and its amount (Figma 1665:234397). */
export const SplitPartRow = ({ edit, index, indicators, isAmountWrong }: ISplitPartRowProps) => {
  const { t } = useTranslation('cashFlow');
  const errorId = useId();
  const { form, removePart } = edit;
  const part = index + 1;
  const choiceError = form.formState.errors.parts?.[index]?.choice?.message;

  return (
    <GridRow>
      <GridCell className={styles.partNo}>{part}</GridCell>
      <GridCell>
        <Select
          aria-describedby={choiceError ? errorId : undefined}
          aria-invalid={Boolean(choiceError)}
          aria-label={t('split.indicatorOf', { part })}
          className={cn(styles.select, styles.partField)}
          {...form.register(`parts.${index}.choice`)}
        >
          {indicatorOptions(indicators.choices, t('form.choose'))}
        </Select>
        {choiceError ? (
          <FieldError id={errorId}>{t(choiceError, { field: t('edit.newIndicator') })}</FieldError>
        ) : null}
      </GridCell>
      <GridCell className={styles.partAmount} type="number">
        <Controller
          control={form.control}
          name={`parts.${index}.amount`}
          render={({ field }) => (
            <NumberInput
              ref={field.ref}
              aria-invalid={isAmountWrong}
              aria-label={t('split.amountOf', { part })}
              name={field.name}
              onBlur={field.onBlur}
              onValueChange={field.onChange}
              value={field.value}
            />
          )}
        />
      </GridCell>
      <GridCell className={styles.partAction}>
        <button
          aria-label={t('split.removeOf', { part })}
          className={styles.textButton}
          onClick={() => removePart(index)}
          type="button"
        >
          {t('split.remove')}
        </button>
      </GridCell>
    </GridRow>
  );
};
