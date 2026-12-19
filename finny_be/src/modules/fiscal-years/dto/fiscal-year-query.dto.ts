import { ELockStatus, IFiscalYearListFilter } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsISO8601, IsOptional } from 'class-validator';

/** UC 4.3 bước 1: the filter on the status of a year. */
export class FiscalYearQueryDto implements IFiscalYearListFilter {
  @ApiPropertyOptional({ enum: ELockStatus, description: 'Left out: every year' })
  @IsOptional()
  @IsEnum(ELockStatus)
  status?: ELockStatus;
}

export class RemoveFiscalYearQueryDto {
  @ApiProperty({
    format: 'date-time',
    description: '`updatedAt` of the year as the list read it: a newer one is refused',
  })
  @IsISO8601({ strict: true })
  expectedUpdatedAt!: string;
}
