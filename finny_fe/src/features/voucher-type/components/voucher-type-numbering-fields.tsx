import { DEFAULT_SUGGESTED_PATTERN, NUMBERING_SEQ_LENGTH_MAX } from '@finny/shared';
import { Controller, useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { NumberingPatternEditor } from '@/features/numbering-rule';
import { getVnTodayIso } from '@/lib';
import { cn, Field, FieldError, FieldLabel, Input, LimitedInput } from '@mindra-ui';

import { usePatternDescription } from '../use-voucher-type-labels';
import { composeSampleNumber, getSampleYear } from '../voucher-type-view';
import styles from './voucher-type.module.css';

import type { IVoucherTypeFieldsProps } from './voucher-type-form-fields';

const SEQ_LENGTH_DIGITS = String(NUMBERING_SEQ_LENGTH_MAX).length;

interface IVoucherTypeNumberingFieldsProps extends Omit<IVoucherTypeFieldsProps, 'type'> {
  /** The form is open for typing; otherwise the pattern is read in words. */
  isEditing: boolean;
}

/**
 * Bảng 4.10a rows 9 and 10 (Figma 673:155700): "Mẫu số gợi ý" and "Độ dài phần số gợi ý"; under
 * them the first number they give, worked out again at every change as FIN-13 prints it. The
 * pattern reads in words as Figma draws it; while editing it is the pattern editor of 4.17
 * (QT-71), empty for the default pattern.
 */
export const VoucherTypeNumberingFields = ({
  form,
  errorOf,
  isEditing,
}: IVoucherTypeNumberingFieldsProps) => {
  const { t } = useTranslation('voucherType');
  const describePattern = usePatternDescription();
  const [name, defaultPrefix, suggestedPattern, suggestedSeqLength] = form.watch([
    'name',
    'defaultPrefix',
    'suggestedPattern',
    'suggestedSeqLength',
  ]);
  const year = getSampleYear(getVnTodayIso());
  const number = composeSampleNumber({ defaultPrefix, suggestedPattern, suggestedSeqLength }, year);
  const trimmedName = name.trim();
  const sample = trimmedName
    ? t('field.sample', { name: trimmedName, year, number })
    : t('field.sampleUnnamed', { year, number });
  const { field: unread } = useController({ control: form.control, name: 'patternUnread' });
  const patternError = errorOf('patternUnread') ?? errorOf('suggestedPattern');
  const lengthError = errorOf('suggestedSeqLength');

  return (
    <>
      <Field data-invalid={Boolean(patternError)}>
        <FieldLabel htmlFor="voucher-type-pattern">{t('field.pattern')}</FieldLabel>
        {isEditing ? (
          <Controller
            control={form.control}
            name="suggestedPattern"
            render={({ field }) => (
              <NumberingPatternEditor
                id="voucher-type-pattern"
                isInvalid={Boolean(patternError)}
                onChange={field.onChange}
                onUnreadChange={unread.onChange}
                unread={unread.value}
                value={field.value}
              />
            )}
          />
        ) : (
          <Input
            readOnly
            id="voucher-type-pattern"
            value={describePattern(suggestedPattern.trim() || DEFAULT_SUGGESTED_PATTERN)}
          />
        )}
        <FieldError>{patternError}</FieldError>
        {number === null ? null : (
          <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{sample}</p>
        )}
      </Field>
      <Field data-invalid={Boolean(lengthError)}>
        <FieldLabel htmlFor="voucher-type-seq-length">{t('field.seqLength')}</FieldLabel>
        <LimitedInput
          aria-invalid={Boolean(lengthError)}
          cutNote={t('error.cut', { field: t('field.seqLength'), max: SEQ_LENGTH_DIGITS })}
          id="voucher-type-seq-length"
          inputMode="numeric"
          maxLength={SEQ_LENGTH_DIGITS}
          {...form.register('suggestedSeqLength')}
        />
        <FieldError>{lengthError}</FieldError>
        <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('field.seqLengthHint')}</p>
      </Field>
    </>
  );
};
