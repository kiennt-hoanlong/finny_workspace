import { EPartnerMergeSuggestionStatus, IPartnerMergeSuggestionListQuery } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

/** Filters of `GET /partner-merge-suggestions`. Results are oldest first. */
export class PartnerMergeSuggestionQueryDto
  extends PaginationQueryDto
  implements IPartnerMergeSuggestionListQuery
{
  @ApiPropertyOptional({
    enum: EPartnerMergeSuggestionStatus,
    description: 'Left out: every status.',
  })
  @IsOptional()
  @IsEnum(EPartnerMergeSuggestionStatus)
  status?: EPartnerMergeSuggestionStatus;
}
