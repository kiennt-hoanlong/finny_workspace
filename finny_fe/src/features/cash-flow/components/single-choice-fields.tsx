import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, Field, FieldError, FieldLabel, NumberInput, Select } from '@mindra-ui';

import { isTotalIndicator, useCashFlowRefusal } from '../use-cash-flow-refusal';
import styles from './cash-flow.module.css';
import { indicatorOptions } from './indicator-options';

import type { TEditIndicatorForm } from '../use-edit-indicator';
import type { TIndicatorChoices } from '../use-indicator-choices';

interface ISingleChoiceFieldsProps {
  edit: TEditIndicatorForm;
  indicators: TIndicatorChoices;
}

/**
 * "Chỉ tiêu mới" for the whole line, whose amount it takes, and the way to split it (Figma
 * 1665:234292). The indicator the server refused as a total line is told under the select (4b).
 */
export const SingleChoiceFields = ({ edit, indicators }: ISingleChoiceFieldsProps) => {
  const { t } = useTranslation('cashFlow');
  const describeRefusal = useCashFlowRefusal('edit');
  const id = useId();
  const { error, form, lineAmount, startSplit } = edit;
  const label = t('edit.newIndicator');
  const schemaError = form.formState.errors.parts?.[0]?.choice?.message;
  const totalError = isTotalIndicator(error) ? describeRefusal(error) : null;
  const message = schemaError ? t(schemaError, { field: label }) : totalError;

  return (
    <>
      <div className={styles.choiceRow}>
        <Field data-invalid={message !== null}>
          <FieldLabel className={styles.required} htmlFor={`${id}-choice`}>
            {label}
          </FieldLabel>
          <Select
            aria-describedby={message === null ? undefined : `${id}-error`}
            aria-invalid={message !== null}
            aria-required="true"
            className={styles.select}
            id={`${id}-choice`}
            {...form.register('parts.0.choice')}
          >
            {indicatorOptions(indicators.choices, t('form.choose'))}
          </Select>
          {message === null ? null : <FieldError id={`${id}-error`}>{message}</FieldError>}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-amount`}>{t('edit.amount')}</FieldLabel>
          <NumberInput
            readOnly
            className={styles.readOnly}
            id={`${id}-amount`}
            value={lineAmount}
          />
        </Field>
      </div>
      <Button className={styles.startButton} onClick={startSplit} type="button" variant="outline">
        {t('edit.split')}
      </Button>
    </>
  );
};
