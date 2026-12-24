import {
  SAMPLE_ENTRY_CODE_MAX_LENGTH,
  SAMPLE_ENTRY_CODE_PATTERN,
  SAMPLE_ENTRY_NAME_MAX_LENGTH,
  SAMPLE_ENTRY_TEXT_MAX_LENGTH,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ApprovalTextField } from '@/features/approval';
import { filterTypedCode } from '@/lib';
import { cn, Field, FieldError, FieldLabel, LimitedInput, Select, SelectOption } from '@mindra-ui';

import { composeRefText } from '../sample-entry-view';
import styles from './sample-entry.module.css';

import type { ISampleEntryRef } from '@finny/shared';
import type { ChangeEvent } from 'react';

import type { TSampleEntryFieldError, TSampleEntryForm } from '../use-sample-entry-form';

interface ITextFieldProps {
  form: TSampleEntryForm;
  name: 'code' | 'name';
  label: string;
  maxLength: number;
  errorText: string | undefined;
  /** Shown but not typed in (issue #59). */
  isReadOnly?: boolean;
}

/**
 * A box of Bảng 4.11a: typing stops at its length, a longer paste is cut and says so. The code box
 * also drops what a code may not hold as it is typed (2.3 dòng 15).
 */
const SampleEntryTextField = ({
  form,
  name,
  label,
  maxLength,
  errorText,
  isReadOnly = false,
}: ITextFieldProps) => {
  const { t } = useTranslation('sampleEntry');
  const id = `sample-entry-${name}`;
  const field = form.register(name);
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (name === 'code') filterTypedCode(event, SAMPLE_ENTRY_CODE_PATTERN);
    void field.onChange(event);
  };
  return (
    <Field data-invalid={Boolean(errorText)}>
      <FieldLabel className={styles.required} htmlFor={id}>
        {label}
      </FieldLabel>
      <LimitedInput
        aria-invalid={Boolean(errorText)}
        className={cn(isReadOnly && styles.readOnly)}
        cutNote={t('error.cut', { field: label, max: maxLength })}
        id={id}
        maxLength={maxLength}
        readOnly={isReadOnly}
        {...field}
        onChange={handleChange}
      />
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};

interface IChoiceFieldProps {
  form: TSampleEntryForm;
  name: 'voucherTypeId' | 'expenseItemId';
  label: string;
  choices: ISampleEntryRef[];
}

/** Bảng 4.11a dòng 3, 4: not required, "Không chọn" first. */
const SampleEntryChoiceField = ({ form, name, label, choices }: IChoiceFieldProps) => {
  const { t } = useTranslation('sampleEntry');
  const id = `sample-entry-${name}`;
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select id={id} {...form.register(name)}>
        <SelectOption value="">{t('field.none')}</SelectOption>
        {choices.map((choice) => (
          <SelectOption key={choice.id} value={choice.id}>
            {composeRefText(choice)}
          </SelectOption>
        ))}
      </Select>
    </Field>
  );
};

interface ISampleEntryFormFieldsProps {
  form: TSampleEntryForm;
  errorOf: TSampleEntryFieldError;
  voucherTypes: ISampleEntryRef[];
  expenseItems: ISampleEntryRef[];
  isCodeLocked: boolean;
}

/** Bảng 4.11a rows 1 to 6 in the order of Figma a1; row 7 is `SampleEntryCashFlowField`. */
export const SampleEntryFormFields = ({
  form,
  errorOf,
  voucherTypes,
  expenseItems,
  isCodeLocked,
}: ISampleEntryFormFieldsProps) => {
  const { t } = useTranslation('sampleEntry');
  const textProps = { maxLength: SAMPLE_ENTRY_TEXT_MAX_LENGTH, errorText: undefined };

  return (
    <div className={styles.formFields}>
      <SampleEntryTextField
        errorText={errorOf('code')}
        form={form}
        isReadOnly={isCodeLocked}
        label={t('field.code')}
        maxLength={SAMPLE_ENTRY_CODE_MAX_LENGTH}
        name="code"
      />
      <SampleEntryChoiceField
        choices={voucherTypes}
        form={form}
        label={t('field.voucherType')}
        name="voucherTypeId"
      />
      <SampleEntryChoiceField
        choices={expenseItems}
        form={form}
        label={t('field.expenseItem')}
        name="expenseItemId"
      />
      <ApprovalTextField
        {...textProps}
        cutNote={t('error.cut', { field: t('field.keywords'), max: SAMPLE_ENTRY_TEXT_MAX_LENGTH })}
        id="sample-entry-keywords"
        label={t('field.keywords')}
        rows={2}
        {...form.register('keywords')}
      />
      <div className={cn(styles.wide)}>
        <SampleEntryTextField
          errorText={errorOf('name')}
          form={form}
          label={t('field.name')}
          maxLength={SAMPLE_ENTRY_NAME_MAX_LENGTH}
          name="name"
        />
      </div>
      <div className={styles.wide}>
        <ApprovalTextField
          {...textProps}
          id="sample-entry-description"
          label={t('field.description')}
          rows={2}
          cutNote={t('error.cut', {
            field: t('field.description'),
            max: SAMPLE_ENTRY_TEXT_MAX_LENGTH,
          })}
          {...form.register('description')}
        />
      </div>
    </div>
  );
};
