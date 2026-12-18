import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, Field, FieldError, FieldLabel, NumberInput, Select } from '@mindra-ui';

import styles from './cash-flow.module.css';
import { indicatorOptions } from './indicator-options';

import type { UseFormReturn } from 'react-hook-form';

import type { TEditIndicatorFormValues } from '../form-schemas';
import type { TIndicatorChoices } from '../use-indicator-choices';

interface ISingleChoiceFieldsProps {
  form: UseFormReturn<TEditIndicatorFormValues>;
  indicators: TIndicatorChoices;
  /** The whole line: one indicator takes all of it. */
  amount: number;
  /** The code of the indicator 6.2 refused as a total line (UC 4.14, 4b). */
  refusedTotalCode: string | null;
  onSplit: () => void;
}

/** "Chỉ tiêu mới" for the whole line, and the way to split it (Figma 743:75439, 1475:298196). */
export const SingleChoiceFields = ({
  form,
  indicators,
  amount,
  refusedTotalCode,
  onSplit,
}: ISingleChoiceFieldsProps) => {
  const { t } = useTranslation('cashFlow');
  const id = useId();
  const schemaError = form.formState.errors.parts?.[0]?.choice?.message;
  const totalError =
    refusedTotalCode === null ? null : t('edit.totalChosen', { code: refusedTotalCode });
  const message = schemaError ? t(schemaError) : totalError;

  return (
    <>
      <div className={styles.choiceRow}>
        <Field data-invalid={message !== null}>
          <FieldLabel className={styles.required} htmlFor={`${id}-choice`}>
            {t('edit.newIndicator')}
          </FieldLabel>
          <Select
            aria-invalid={message !== null}
            aria-required="true"
            className={styles.select}
            id={`${id}-choice`}
            {...form.register('parts.0.choice')}
          >
            {indicatorOptions(indicators.choices, t('form.choose'))}
          </Select>
          {message === null ? null : <FieldError>{message}</FieldError>}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-amount`}>{t('edit.amount')}</FieldLabel>
          <NumberInput readOnly className={styles.readOnly} id={`${id}-amount`} value={amount} />
        </Field>
      </div>
      <Button className={styles.startButton} onClick={onSplit} type="button" variant="outline">
        {t('edit.split')}
      </Button>
    </>
  );
};
