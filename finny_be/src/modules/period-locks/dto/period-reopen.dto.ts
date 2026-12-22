import { IPeriodReopenInput, PERIOD_LOCK_REASON_MAX_LENGTH } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Mở lại bước 3: the reason, required (3a), up to 1.000 characters; when the CEO must confirm it
 * (4a) the send dialog's, up to 500, with its evidence files. A blank reason reaches the service,
 * which answers it with the code of its dialog.
 */
export class PeriodReopenDto implements IPeriodReopenInput {
  @ApiProperty({ maxLength: PERIOD_LOCK_REASON_MAX_LENGTH })
  @IsString()
  @MaxLength(PERIOD_LOCK_REASON_MAX_LENGTH)
  reason!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  evidenceFileIds?: string[];
}
