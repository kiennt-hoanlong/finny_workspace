import { ELockStatus, IAccountingPeriodListFilter } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';

/** UC 4.4 bước 1: the status filter of the period list. */
export class AccountingPeriodQueryDto implements IAccountingPeriodListFilter {
  @ApiPropertyOptional({ enum: ELockStatus, description: 'Left out: every period' })
  @IsOptional()
  @IsEnum(ELockStatus)
  status?: ELockStatus;
}
