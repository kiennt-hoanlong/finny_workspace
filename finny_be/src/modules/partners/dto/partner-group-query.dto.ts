import { IPartnerGroupListQuery, PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { parseBooleanFlag, trimText } from '../../../common/dto/transforms';

/** Filters of `GET /partner-groups`. Results are in the order of their codes. */
export class PartnerGroupQueryDto extends PaginationQueryDto implements IPartnerGroupListQuery {
  @ApiPropertyOptional({
    maxLength: PARTNER_SEARCH_MAX_LENGTH,
    description: 'Part of the code or the name, case ignored.',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(PARTNER_SEARCH_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({ type: Boolean, description: 'A form offers only the active groups.' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isActive?: boolean;
}
