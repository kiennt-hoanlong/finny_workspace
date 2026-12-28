import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { cn, DateInput, Field, FieldError, FieldLabel, formatIsoAsVnDate, Input } from '@mindra-ui';

import { FIRST_NUMBERING_DATE } from '../config';
import styles from './numbering-rule.module.css';

import type { TNumberingRuleForm } from '../use-numbering-rule-form';

const ID = 'numbering-effectiveFrom';
const ERROR_ID = `${ID}-error`;

interface INumberingDateFieldProps {
  ruleForm: TNumberingRuleForm;
  /** The label, which a refusal also names. */
  label: string;
  /** The sentence of a refusal under the field, in words. */
  error: string | undefined;
}

/**
 * Bảng 4.17a row 9: "Hiệu lực từ ngày", or "Ngày hiệu lực mới" on Đổi từ ngày with the hint of
 * Figma 753:29418. The first rule of a row is read only at 01/01/2027 (QT-73 h), told as the fixed
 * start number is ("Cố định là 1").
 */
export const NumberingDateField = ({ ruleForm, label, error }: INumberingDateFieldProps) => {
  const { t } = useTranslation('numberingRule');
  const { form, isChange, isDateFixed } = ruleForm;
  const hint = (text: string) => (
    <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{text}</p>
  );
  const firstDate = formatIsoAsVnDate(FIRST_NUMBERING_DATE);

  return (
    <Field>
      <FieldLabel className={styles.required} htmlFor={ID}>
        {label}
      </FieldLabel>
      {isDateFixed ? (
        <Input readOnly className={styles.readOnly} id={ID} value={firstDate} />
      ) : (
        <Controller
          control={form.control}
          name="effectiveFrom"
          render={({ field }) => (
            <DateInput
              aria-describedby={error ? ERROR_ID : undefined}
              aria-invalid={error ? true : undefined}
              id={ID}
              onValueChange={(value) => field.onChange(value ?? '')}
              pickerLabel={t('field.pickDate')}
              value={field.value === '' ? null : field.value}
            />
          )}
        />
      )}
      {isDateFixed ? hint(t('field.fixedDate', { date: firstDate })) : null}
      {isChange ? hint(t('field.nextCycleHint')) : null}
      {error ? <FieldError id={ERROR_ID}>{error}</FieldError> : null}
    </Field>
  );
};
