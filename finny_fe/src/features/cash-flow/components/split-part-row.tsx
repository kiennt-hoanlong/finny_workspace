import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { cn, FieldError, GridCell, GridRow, NumberInput, Select } from '@mindra-ui';

import styles from './cash-flow.module.css';
import { indicatorOptions } from './indicator-options';

import type { UseFormReturn } from 'react-hook-form';

import type { TEditIndicatorFormValues } from '../form-schemas';
import type { TIndicatorChoices } from '../use-indicator-choices';

interface ISplitPartRowProps {
  form: UseFormReturn<TEditIndicatorFormValues>;
  index: number;
  indicators: TIndicatorChoices;
  /** One part is left: it cannot go, it is the whole line. */
  canRemove: boolean;
  onRemove: () => void;
}

/** A part of a split: its indicator and its amount (Figma 743:75811). */
export const SplitPartRow = ({
  form,
  index,
  indicators,
  canRemove,
  onRemove,
}: ISplitPartRowProps) => {
  const { t } = useTranslation('cashFlow');
  const part = index + 1;
  const errors = form.formState.errors.parts?.[index];
  const choiceError = errors?.choice?.message;
  const amountError = errors?.amount?.message;

  return (
    <GridRow>
      <GridCell className={styles.partNo}>{part}</GridCell>
      <GridCell>
        <Select
          aria-invalid={Boolean(choiceError)}
          aria-label={t('split.indicatorOf', { part })}
          className={cn(styles.select, styles.partField)}
          {...form.register(`parts.${index}.choice`)}
        >
          {indicatorOptions(indicators.choices, t('form.choose'))}
        </Select>
        {choiceError ? <FieldError>{t(choiceError)}</FieldError> : null}
      </GridCell>
      <GridCell className={styles.partAmount} type="number">
        <Controller
          control={form.control}
          name={`parts.${index}.amount`}
          render={({ field }) => (
            <NumberInput
              ref={field.ref}
              aria-invalid={Boolean(amountError)}
              aria-label={t('split.amountOf', { part })}
              name={field.name}
              onBlur={field.onBlur}
              onValueChange={field.onChange}
              value={field.value}
            />
          )}
        />
        {amountError ? <FieldError>{t(amountError)}</FieldError> : null}
      </GridCell>
      <GridCell className={styles.partAction}>
        <button
          aria-label={t('split.removeOf', { part })}
          className={styles.textButton}
          disabled={!canRemove}
          onClick={onRemove}
          type="button"
        >
          {t('split.remove')}
        </button>
      </GridCell>
    </GridRow>
  );
};
