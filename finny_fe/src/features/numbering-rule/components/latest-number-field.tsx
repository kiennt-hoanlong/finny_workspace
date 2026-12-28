import { useState } from 'react';

import { NUMBERING_LATEST_NUMBER_MAX_LENGTH, readLatestNumber } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Field, FieldError, FieldLabel, LimitedInput, readIsoDate } from '@mindra-ui';

import { FIRST_NUMBERING_DATE } from '../config';
import { getPatternWordKeys } from '../numbering-view';
import styles from './numbering-rule.module.css';

import type { ILatestNumberReading } from '@finny/shared';
import type { KeyboardEvent } from 'react';

import type { TNumberingRuleForm } from '../use-numbering-rule-form';

type TReading = { kind: 'read'; reading: ILatestNumberReading } | { kind: 'unread'; text: string };

interface ILatestNumberFieldProps {
  ruleForm: TNumberingRuleForm;
  /** The values were filled from the number, or are no longer. */
  onReadChange: (isRead: boolean) => void;
}

const FIELD_ID = 'numbering-latest-number';

/**
 * "Số chứng từ gần nhất" (4.17 bước 3, 3a, 3b): read once the user leaves the field or presses
 * Enter. A number read fills the form and says what was read (Figma 681:60726); one that is not
 * keeps the form as it is, with the sentence of 3a.
 */
export const LatestNumberField = ({ ruleForm, onReadChange }: ILatestNumberFieldProps) => {
  const { t } = useTranslation('numberingRule');
  const { t: tCommon } = useTranslation('common');
  const { form, draft, applyReading } = ruleForm;
  const [result, setResult] = useState<TReading | null>(null);
  const field = form.register('latestNumber');

  const read = (text: string): void => {
    const trimmed = text.trim();
    if (trimmed === '') {
      setResult(null);
      return;
    }
    const day = readIsoDate(draft.effectiveFrom) ?? FIRST_NUMBERING_DATE;
    const reading = readLatestNumber(trimmed, day);
    setResult(reading ? { kind: 'read', reading } : { kind: 'unread', text: trimmed });
    onReadChange(reading !== null);
    if (reading) applyReading(reading);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    read(event.currentTarget.value);
  };
  const describeReading = (reading: ILatestNumberReading): string => {
    const words = (getPatternWordKeys(reading.pattern) ?? []).map((key) => t(key)).join(', ');
    const details = [
      reading.prefix ? t('latest.prefix', { prefix: reading.prefix }) : null,
      t('latest.pattern', { pattern: words }),
      t('latest.length', { length: reading.seqLength }),
      reading.startNumber > 1 ? t('latest.next', { next: reading.startNumber }) : null,
    ];
    return t('latest.recognized', { details: details.filter(Boolean).join('; ') });
  };

  return (
    <Field className={styles.wide}>
      <FieldLabel htmlFor={FIELD_ID}>{t('field.latestNumber')}</FieldLabel>
      <LimitedInput
        {...field}
        aria-invalid={result?.kind === 'unread' || undefined}
        id={FIELD_ID}
        maxLength={NUMBERING_LATEST_NUMBER_MAX_LENGTH}
        onKeyDown={handleKeyDown}
        cutNote={tCommon('input.cut', {
          field: t('field.latestNumber'),
          max: NUMBERING_LATEST_NUMBER_MAX_LENGTH,
        })}
        onBlur={(event) => {
          void field.onBlur(event);
          read(event.target.value);
        }}
      />
      {result?.kind === 'unread' ? (
        <FieldError>{t('latest.notRecognized', { text: result.text })}</FieldError>
      ) : null}
      {result?.kind === 'read' ? (
        <p className={cn(styles.hint, 'mindra-text-xs-regular')}>
          {describeReading(result.reading)}
        </p>
      ) : null}
    </Field>
  );
};
