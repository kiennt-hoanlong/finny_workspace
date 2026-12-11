import {
  BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  EEmployeeWarning,
  EMPLOYEE_CODE_MAX_LENGTH,
  EMPLOYEE_JOB_TITLE_MAX_LENGTH,
  EMPLOYEE_NAME_MAX_LENGTH,
  ICreateEmployeeInput,
  IInitialPayrollAccountInput,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  NullableIdField,
  NullableTextField,
  RequiredTextField,
} from '../../../common/dto/form-fields';
import { NullableDayField, PersonalNumberField } from './employee-form-fields';

/** Step 4: an account typed on a new record. Missing pieces are answered by the service. */
export class InitialPayrollAccountDto implements IInitialPayrollAccountInput {
  @RequiredTextField(36)
  bankId!: string;

  @RequiredTextField(40)
  accountNo!: string;

  @RequiredTextField(BANK_ACCOUNT_HOLDER_MAX_LENGTH)
  holder!: string;

  @RequiredTextField(36)
  documentId!: string;
}

/**
 * FIN-01 Bảng 4.8. The company is always the working company (QT-21 a). Required fields and every
 * rule are answered by the service, all at once.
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

  @ApiProperty({ type: InitialPayrollAccountDto, nullable: true })
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @ValidateNested()
  @Type(() => InitialPayrollAccountDto)
  payrollAccount!: InitialPayrollAccountDto | null;

  @ApiProperty({ enum: Object.values(EEmployeeWarning), isArray: true, required: false })
  @IsOptional()
  @IsArray()
  @IsIn(Object.values(EEmployeeWarning), { each: true })
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  acknowledged: EEmployeeWarning[] = [];
}
