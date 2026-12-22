import {
  EAuditModule,
  ENumberResetCycle,
  NUMBERING_PREFIX_MAX_LENGTH,
  RETENTION_PERIODS,
  VOUCHER_TYPE_CODE_MAX_LENGTH,
  VOUCHER_TYPE_NAME_MAX_LENGTH,
  VOUCHER_TYPE_TT99_FORM_MAX_LENGTH,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Checkbox,
  cn,
  Field,
  FieldError,
  FieldLabel,
  Input,
  LimitedInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import { CUSTOM_FORM_CHOICES } from '../schemas';
import { useModuleLabel } from '../use-voucher-type-labels';
import styles from './voucher-type.module.css';

import type { IVoucherType } from '@finny/shared';

import type { TVoucherTypeFieldError, TVoucherTypeForm } from '../use-voucher-type-form';

export interface IVoucherTypeFieldsProps {
  form: TVoucherTypeForm;
  errorOf: TVoucherTypeFieldError;
  /** The type as saved; `null` on "Thêm loại chứng từ". */
  type: IVoucherType | null;
}

interface ITextFieldProps extends Omit<IVoucherTypeFieldsProps, 'type'> {
  name: 'code' | 'name' | 'defaultPrefix' | 'tt99FormNo';
  label: string;
  maxLength: number;
  isRequired?: boolean;
  isReadOnly?: boolean;
}

/** A box of Bảng 4.10a: typing stops at its length, a longer paste is cut and says so. */
const VoucherTypeTextField = ({
  form,
  errorOf,
  name,
  label,
  maxLength,
  isRequired = false,
  isReadOnly = false,
}: ITextFieldProps) => {
  const { t } = useTranslation('voucherType');
  const id = `voucher-type-${name}`;
  const error = errorOf(name);

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel className={cn(isRequired && styles.required)} htmlFor={id}>
        {label}
      </FieldLabel>
      <LimitedInput
        aria-invalid={Boolean(error)}
        className={cn(isReadOnly && styles.readOnly)}
        cutNote={t('error.cut', { field: label, max: maxLength })}
        id={id}
        maxLength={maxLength}
        readOnly={isReadOnly}
        {...form.register(name)}
      />
      <FieldError>{error}</FieldError>
    </Field>
  );
};

/**
 * Bảng 4.10a rows 1 to 8 and 11 in the order of Figma 673:155700. The code is read only once the
 * type is used (QT-02), "Mẫu tự thiết kế" of Phiếu kế toán always (QT-45 c).
 */
export const VoucherTypeFormFields = ({ form, errorOf, type }: IVoucherTypeFieldsProps) => {
  const { t } = useTranslation('voucherType');
  const moduleLabel = useModuleLabel();
  const shared = { form, errorOf };
  const retentionError = errorOf('retention');

  return (
    <>
      <VoucherTypeTextField
        {...shared}
        isRequired
        isReadOnly={type?.isUsed === true}
        label={t('field.code')}
        maxLength={VOUCHER_TYPE_CODE_MAX_LENGTH}
        name="code"
      />
      <VoucherTypeTextField
        {...shared}
        isRequired
        label={t('field.name')}
        maxLength={VOUCHER_TYPE_NAME_MAX_LENGTH}
        name="name"
      />
      <VoucherTypeTextField
        {...shared}
        label={t('field.prefix')}
        maxLength={NUMBERING_PREFIX_MAX_LENGTH}
        name="defaultPrefix"
      />
      <Field>
        <FieldLabel htmlFor="voucher-type-module">{t('field.module')}</FieldLabel>
        <Select id="voucher-type-module" {...form.register('moduleCode')}>
          <SelectOption value="">{t('field.modulePlaceholder')}</SelectOption>
          {Object.values(EAuditModule).map((module) => (
            <SelectOption key={module} value={module}>
              {moduleLabel(module)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <VoucherTypeTextField
        {...shared}
        label={t('field.tt99FormNo')}
        maxLength={VOUCHER_TYPE_TT99_FORM_MAX_LENGTH}
        name="tt99FormNo"
      />
      <Field>
        <FieldLabel className={styles.required} htmlFor="voucher-type-custom-form">
          {t('field.isCustomForm')}
        </FieldLabel>
        {type?.isSystem ? (
          <Input
            readOnly
            className={styles.readOnly}
            id="voucher-type-custom-form"
            value={type.isCustomForm ? t('yes') : t('no')}
          />
        ) : (
          <Select id="voucher-type-custom-form" {...form.register('isCustomForm')}>
            {CUSTOM_FORM_CHOICES.map((choice) => (
              <SelectOption key={choice} value={choice}>
                {choice === 'true' ? t('yes') : t('no')}
              </SelectOption>
            ))}
          </Select>
        )}
      </Field>
      <Field data-invalid={Boolean(retentionError)}>
        <FieldLabel className={styles.required} htmlFor="voucher-type-retention">
          {t('field.retention')}
        </FieldLabel>
        <Select
          aria-invalid={Boolean(retentionError)}
          id="voucher-type-retention"
          {...form.register('retention')}
        >
          <SelectOption value="">{t('field.retentionPlaceholder')}</SelectOption>
          {RETENTION_PERIODS.map((period) => (
            <SelectOption key={period} value={period}>
              {t(`retention.${period}`)}
            </SelectOption>
          ))}
        </Select>
        <FieldError>{retentionError}</FieldError>
      </Field>
      <Field>
        <FieldLabel className={styles.required} htmlFor="voucher-type-reset-cycle">
          {t('field.resetCycle')}
        </FieldLabel>
        <Select id="voucher-type-reset-cycle" {...form.register('defaultResetCycle')}>
          {Object.values(ENumberResetCycle).map((cycle) => (
            <SelectOption key={cycle} value={cycle}>
              {t(`resetCycle.${cycle}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <div className={cn(styles.wide, styles.checkboxField)}>
        <label className={cn(styles.checkboxLabel, 'mindra-text-sm-regular')}>
          <Checkbox {...form.register('isDirectPosting')} />
          {t('field.isDirectPosting')}
        </label>
        <p className={cn(styles.checkboxHint, 'mindra-text-xs-regular')}>
          {t('field.isDirectPostingHint')}
        </p>
      </div>
    </>
  );
};
