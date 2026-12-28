import { IPeriodLockInput, PERIOD_LOCK_REASON_MAX_LENGTH } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { trimTextOrNull } from '../../../common/dto/transforms';

/**
 * Bước 4: an optional reason; 4a confirmed by pressing "Khóa kỳ" under its warning line. A reason
 * too long reaches the service, which answers it with its own code (mục 2.3 dòng 9).
 */
export class PeriodLockDto implements IPeriodLockInput {
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: PERIOD_LOCK_REASON_MAX_LENGTH })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  reason?: string | null;

  @ApiPropertyOptional({
    description:
      '4a: sent when the dialog showed the expiring request; pressing "Khóa kỳ" confirms it',
  })
  @IsOptional()
  @IsBoolean()
  isExpiryConfirmed?: boolean;
}
