import {
  EPartnerMergeSuggestionStatus,
  IPartnerMergeSuggestionListQuery,
  PARTNER_SEARCH_MAX_LENGTH,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { trimText } from '../../../common/dto/transforms';

/**
 * Filters of `GET /partner-merge-suggestions`. Those waiting come oldest first; of another status, or
 * of every one, newest first (UC 4.1 step 7).
 */
export class PartnerMergeSuggestionQueryDto
  extends PaginationQueryDto
  implements IPartnerMergeSuggestionListQuery
{
  @ApiPropertyOptional({
    maxLength: PARTNER_SEARCH_MAX_LENGTH,
    description:
      'Part of the code or the name of either partner, case and Vietnamese marks ignored.',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(PARTNER_SEARCH_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({
    enum: EPartnerMergeSuggestionStatus,
    description: 'Left out: every status.',
  })
  @IsOptional()
  @IsEnum(EPartnerMergeSuggestionStatus)
  status?: EPartnerMergeSuggestionStatus;
}
