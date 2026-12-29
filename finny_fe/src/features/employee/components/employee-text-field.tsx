import {
  EMPLOYEE_CODE_MAX_LENGTH,
  EMPLOYEE_CODE_PATTERN,
  EMPLOYEE_JOB_TITLE_MAX_LENGTH,
  EMPLOYEE_NAME_MAX_LENGTH,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { filterTypedCode } from '@/lib';
import { Field, FieldError, FieldLabel, LimitedInput } from '@mindra-ui';

import type { ChangeEvent } from 'react';

import type { TEmployeeForm } from '../schemas';

const MAX_LENGTHS = {
  code: EMPLOYEE_CODE_MAX_LENGTH,
  fullName: EMPLOYEE_NAME_MAX_LENGTH,
  jobTitle: EMPLOYEE_JOB_TITLE_MAX_LENGTH,
} as const;

interface IEmployeeTextFieldProps {
  form: TEmployeeForm;
  field: keyof typeof MAX_LENGTHS;
  error: string | null;
  /** Takes only the characters of a code as they are typed (mục 6 dòng 22 c). */
  isCode?: boolean;
  readOnly?: boolean;
  placeholder?: string;
}

/** A text box of Bảng 4.8: a paste over its limit is cut, and said so (MSG-CHUNG-20). */
export const EmployeeTextField = ({
  form,
  field,
  error,
  isCode = false,
  ...box
}: IEmployeeTextFieldProps) => {
  const { t } = useTranslation('employee');
  const { t: tCommon } = useTranslation('common');
  const label = t(`form.${field}`);
  const max = MAX_LENGTHS[field];
  const registered = form.register(field);
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (isCode) filterTypedCode(event, EMPLOYEE_CODE_PATTERN);
    void registered.onChange(event);
  };
  return (
    <Field>
      <FieldLabel htmlFor={`employee-${field}`}>{label}</FieldLabel>
      <LimitedInput
        aria-invalid={error ? true : undefined}
        cutNote={tCommon('input.cut', { field: label, max })}
        id={`employee-${field}`}
        maxLength={max}
        {...box}
        {...registered}
        onChange={handleChange}
      />
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
};
