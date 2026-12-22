import { IPeriodLockInput, PERIOD_LOCK_REASON_MAX_LENGTH } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { trimTextOrNull } from '../../../common/dto/transforms';

/** Bước 4: an optional reason; 4a confirmed by pressing "Khóa kỳ" under its warning line. */
export class PeriodLockDto implements IPeriodLockInput {
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: PERIOD_LOCK_REASON_MAX_LENGTH })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(PERIOD_LOCK_REASON_MAX_LENGTH)
  reason?: string | null;

  @ApiPropertyOptional({
    description:
      '4a: sent when the dialog showed the expiring request; pressing "Khóa kỳ" confirms it',
  })
  @IsOptional()
  @IsBoolean()
  isExpiryConfirmed?: boolean;
}
