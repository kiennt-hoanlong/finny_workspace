import { ICreatePriorLeaverInput } from '@finny/shared';
import { PickType } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { CreateEmployeeDto } from './create-employee.dto';
import { NullableDayField } from './employee-form-fields';

/**
 * Body of `POST /employees/prior-leavers` (QT-43.8): the fields of a new record without the account,
 * the payroll account and the warnings, which are refused when sent (`forbidNonWhitelisted`).
 */
export class CreatePriorLeaverDto
  extends PickType(CreateEmployeeDto, [
    'code',
    'fullName',
    'departmentId',
    'jobTitle',
    'managerId',
    'citizenId',
    'personalTaxCode',
    'socialInsuranceNo',
    'hireDate',
  ] as const)
  implements ICreatePriorLeaverInput
{
  /** Left out, the service answers it as a missing field with the others (5a). */
  @IsOptional()
  @NullableDayField('The last working day, before the group started to use Finny')
  resignationDate!: string | null;
}
