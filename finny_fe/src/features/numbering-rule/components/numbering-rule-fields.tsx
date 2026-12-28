import { ENumberResetCycle, NUMBERING_PREFIX_MAX_LENGTH } from '@finny/shared';
import { Controller, useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  cn,
  Field,
  FieldError,
  FieldLabel,
  Input,
  LimitedInput,
  NumberInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import { NumberingDateField } from './numbering-date-field';
import { NumberingPatternEditor } from './numbering-pattern-editor';
import styles from './numbering-rule.module.css';

import type { TNumberingField } from '../types';
import type { TNumberingRuleForm } from '../use-numbering-rule-form';

interface INumberingRuleFieldsProps {
  ruleForm: TNumberingRuleForm;
  /** The journal entry numbers: Theo năm only (QT-75). */
  isJournal: boolean;
}

const CYCLES = Object.values(ENumberResetCycle);
const ID = (name: string): string => `numbering-${name}`;

/**
 * The fields of Bảng 4.17a rows 4 to 9: in the layout of Thiết lập (Figma 681:60726) or of Đổi từ
 * ngày (753:29418), "Mẫu số" as the pattern editor on its own row. Fixed values show read only.
 */
export const NumberingRuleFields = ({ ruleForm, isJournal }: INumberingRuleFieldsProps) => {
  const { t } = useTranslation('numberingRule');
  const { t: tCommon } = useTranslation('common');
  const { form, isChange, isStartFixed } = ruleForm;
  const { errors } = form.formState;
  const { field: unread } = useController({ control: form.control, name: 'patternUnread' });

  const dateLabel = t(isChange ? 'field.newEffectiveFrom' : 'field.effectiveFrom');

  const errorOf = (name: TNumberingField): string | undefined => {
    const error = errors[name];
    if (!error?.message) return undefined;
    // Only the date can be empty: the one sentence that names a field names it.
    return error.type === 'server' ? error.message : t(error.message, { field: dateLabel });
  };
  const patternError = errors.patternUnread?.message
    ? t(errors.patternUnread.message, { text: unread.value })
    : errorOf('pattern');
  const renderError = (name: TNumberingField) => {
    const text = errorOf(name);
    return text ? <FieldError id={`${ID(name)}-error`}>{text}</FieldError> : null;
  };
  const invalidProps = (name: TNumberingField) => ({
    'aria-invalid': errorOf(name) ? true : undefined,
    'aria-describedby': errorOf(name) ? `${ID(name)}-error` : undefined,
  });
  const label = (name: string, text: string) => (
    <FieldLabel className={styles.required} htmlFor={ID(name)}>
      {text}
    </FieldLabel>
  );
  const hint = (text: string) => (
    <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{text}</p>
  );

  const prefixField = (
    <Field>
      {label('prefix', t('field.prefix'))}
      <LimitedInput
        {...form.register('prefix')}
        {...invalidProps('prefix')}
        id={ID('prefix')}
        maxLength={NUMBERING_PREFIX_MAX_LENGTH}
        cutNote={tCommon('input.cut', {
          field: t('field.prefix'),
          max: NUMBERING_PREFIX_MAX_LENGTH,
        })}
      />
      {renderError('prefix')}
    </Field>
  );
  const patternField = (
    <Field className={styles.wide}>
      {label('pattern', t('field.pattern'))}
      <Controller
        control={form.control}
        name="pattern"
        render={({ field }) => (
          <NumberingPatternEditor
            id={ID('pattern')}
            isInvalid={patternError !== undefined}
            onChange={field.onChange}
            onUnreadChange={unread.onChange}
            unread={unread.value}
            value={field.value}
          />
        )}
      />
      <FieldError>{patternError}</FieldError>
    </Field>
  );
  const lengthField = (
    <Field>
      {label('seqLength', t('field.seqLength'))}
      <Controller
        control={form.control}
        name="seqLength"
        render={({ field }) => (
          <NumberInput
            {...invalidProps('seqLength')}
            id={ID('seqLength')}
            onValueChange={field.onChange}
            value={field.value}
          />
        )}
      />
      {renderError('seqLength')}
    </Field>
  );
  const cycleField = (
    <Field>
      {label('resetCycle', t('field.resetCycle'))}
      {isJournal ? (
        <Input
          readOnly
          className={styles.readOnly}
          id={ID('resetCycle')}
          value={t('cycle.YEARLY')}
        />
      ) : (
        <Select {...form.register('resetCycle')} id={ID('resetCycle')}>
          {CYCLES.map((cycle) => (
            <SelectOption key={cycle} value={cycle}>
              {t(`cycle.${cycle}`)}
            </SelectOption>
          ))}
        </Select>
      )}
    </Field>
  );
  const startField = (
    <Field>
      {label('startNumber', t('field.startNumber'))}
      {isStartFixed ? (
        <NumberInput readOnly className={styles.readOnly} id={ID('startNumber')} value={1} />
      ) : (
        <Controller
          control={form.control}
          name="startNumber"
          render={({ field }) => (
            <NumberInput
              {...invalidProps('startNumber')}
              id={ID('startNumber')}
              onValueChange={field.onChange}
              value={field.value}
            />
          )}
        />
      )}
      {isStartFixed ? hint(t('field.fixedOne')) : renderError('startNumber')}
    </Field>
  );
  const dateField = (
    <NumberingDateField error={errorOf('effectiveFrom')} label={dateLabel} ruleForm={ruleForm} />
  );

  if (isChange) {
    return (
      <div className={styles.formFields}>
        {dateField}
        {prefixField}
        {patternField}
        <div className={styles.threeColumns}>
          {lengthField}
          {startField}
          {cycleField}
        </div>
      </div>
    );
  }
  return (
    <div className={styles.formFields}>
      {prefixField}
      {patternField}
      {lengthField}
      {cycleField}
      {startField}
      {dateField}
    </div>
  );
};
