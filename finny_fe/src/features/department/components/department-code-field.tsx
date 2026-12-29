import { DEPARTMENT_CODE_MAX_LENGTH, DEPARTMENT_CODE_PATTERN } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { filterTypedCode } from '@/lib';
import { cn, Field, FieldError, FieldLabel, LimitedInput } from '@mindra-ui';

import styles from './department.module.css';

import type { TDepartmentFormApi } from '../use-department-form';

interface IDepartmentCodeFieldProps {
  form: TDepartmentFormApi;
  errorText: string | undefined;
  /** The code of a saved department never changes (QT-17 a). */
  isLocked: boolean;
}

/** Bảng 4.7, "Mã phòng ban". */
export const DepartmentCodeField = ({ form, errorText, isLocked }: IDepartmentCodeFieldProps) => {
  const { t } = useTranslation('department');
  const { t: tCommon } = useTranslation('common');
  const codeField = form.register('code');

  return (
    <Field data-invalid={Boolean(errorText)}>
      <FieldLabel className={styles.required} htmlFor="department-code">
        {t('form.code')}
      </FieldLabel>
      <LimitedInput
        aria-invalid={Boolean(errorText)}
        aria-required="true"
        autoComplete="off"
        className={cn(isLocked && styles.readOnly)}
        cutNote={tCommon('input.cut', { field: t('form.code'), max: DEPARTMENT_CODE_MAX_LENGTH })}
        id="department-code"
        maxLength={DEPARTMENT_CODE_MAX_LENGTH}
        readOnly={isLocked}
        {...codeField}
        onChange={(event) => {
          filterTypedCode(event, DEPARTMENT_CODE_PATTERN);
          void codeField.onChange(event);
        }}
      />
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};
