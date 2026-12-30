import {
  ICancelPayrollImportInput,
  IPayrollImportEntryListQuery,
  IPayrollImportListQuery,
  IPayrollImportVersionInput,
  PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { ServiceCheckedTextField } from '../../../common/dto/form-fields';
import { VersionField } from './journal-amend-input.dto';

export class PayrollImportVersionDto implements IPayrollImportVersionInput {
  @VersionField()
  version!: number;
}

export class CancelPayrollImportDto implements ICancelPayrollImportInput {
  @VersionField()
  version!: number;

  @ServiceCheckedTextField(PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH)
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
