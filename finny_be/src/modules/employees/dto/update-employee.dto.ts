import {
  EMPLOYEE_CODE_MAX_LENGTH,
  EMPLOYEE_JOB_TITLE_MAX_LENGTH,
  EMPLOYEE_NAME_MAX_LENGTH,
  IUpdateEmployeeInput,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';
import {
  NullableIdField,
  NullableTextField,
  OptionalTextField,
  RequiredTextField,
} from '../../../common/dto/form-fields';
import { NullableDayField, PersonalNumberField } from './employee-form-fields';

/**
 * Body of an edit. The company never changes, the payroll account only through a request (QT-44.2).
 * Only a field whose value changed is checked (QT-22).
 */
export class UpdateEmployeeDto implements IUpdateEmployeeInput {
  /** Left out, the code stays: a form opened before the release that edits it sends none. */
  @OptionalTextField(EMPLOYEE_CODE_MAX_LENGTH)
  code?: string;

  @RequiredTextField(EMPLOYEE_NAME_MAX_LENGTH)
  fullName!: string;

  @NullableIdField('An active account of the group (QT-21k)')
  userId!: string | null;

  @RequiredTextField(36)
  departmentId!: string;

  @NullableTextField(EMPLOYEE_JOB_TITLE_MAX_LENGTH)
  jobTitle!: string | null;

  @NullableIdField('A working record of the working company, not this one')
  managerId!: string | null;

  @PersonalNumberField()
  citizenId?: string | null;

  @PersonalNumberField()
  personalTaxCode?: string | null;

  @PersonalNumberField()
  socialInsuranceNo?: string | null;

  @NullableDayField('The hire date')
  hireDate!: string | null;

  @ApiProperty({
    format: 'date-time',
    description: '`updatedAt` of the record the form was opened with: a newer one is refused',
  })
  @IsISO8601({ strict: true })
  updatedAt!: string;
}
