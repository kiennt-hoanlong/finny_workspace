import {
  ICancelPayrollImportInput,
  IPayrollImportEntryListQuery,
  IPayrollImportListQuery,
  IPayrollImportVersionInput,
  PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH,
  SALARY_MONTH_PATTERN,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Min } from 'class-validator';
import { RequiredTextField } from '../../../common/dto/form-fields';
import { VersionField } from './journal-amend-input.dto';

/** The fields sent beside the file of route 8.3. */
export class CreatePayrollImportDto {
  @ApiProperty({ example: '2025-07' })
  @Matches(SALARY_MONTH_PATTERN)
  salaryMonth!: string;
}

export class PayrollImportVersionDto implements IPayrollImportVersionInput {
  @VersionField()
  version!: number;
}

export class CancelPayrollImportDto implements ICancelPayrollImportInput {
  @VersionField()
  version!: number;

  /** Blank passes here: the service answers it as `FIELD_REQUIRED`. */
  @RequiredTextField(PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH)
  reason!: string;
}

export class PayrollImportListQueryDto
  implements IPayrollImportListQuery, IPayrollImportEntryListQuery
{
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}
