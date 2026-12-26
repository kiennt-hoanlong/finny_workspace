import {
  EMPLOYEE_CODE_MAX_LENGTH,
  EMPLOYEE_JOB_TITLE_MAX_LENGTH,
  EMPLOYEE_NAME_MAX_LENGTH,
  ICreateEmployeeInput,
} from '@finny/shared';
import {
  NullableIdField,
  NullableTextField,
  RequiredTextField,
} from '../../../common/dto/form-fields';
import { NullableDayField, PersonalNumberField } from './employee-form-fields';

/**
 * FIN-01 Bảng 4.8. The company is always the working company (QT-21 a). Required fields and every
 * rule are answered by the service, all at once. The form has no payroll account (step 4): a body
 * that carries one is refused like any unknown field.
 */
export class CreateEmployeeDto implements ICreateEmployeeInput {
  @RequiredTextField(EMPLOYEE_CODE_MAX_LENGTH)
  code!: string;

  @RequiredTextField(EMPLOYEE_NAME_MAX_LENGTH)
  fullName!: string;

  @NullableIdField('An active account of the group (QT-21k); the name comes from it')
  userId!: string | null;

  @RequiredTextField(36)
  departmentId!: string;

  @NullableTextField(EMPLOYEE_JOB_TITLE_MAX_LENGTH)
  jobTitle!: string | null;

  @NullableIdField('A working record of the working company')
  managerId!: string | null;

  @PersonalNumberField()
  citizenId!: string | null;

  @PersonalNumberField()
  personalTaxCode!: string | null;

  @PersonalNumberField()
  socialInsuranceNo!: string | null;

  @NullableDayField('The hire date')
  hireDate!: string | null;
}
