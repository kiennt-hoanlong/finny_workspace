import {
  EMisaAccountFilter,
  IMisaAccountListFilter,
  MISA_ACCOUNT_QUERY_MAX_LENGTH,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

/** The search and the filter the page shows (UC 4.6 bước 2), for the export. */
export class MisaAccountQueryDto implements IMisaAccountListFilter {
  @ApiPropertyOptional({
    maxLength: MISA_ACCOUNT_QUERY_MAX_LENGTH,
    description: 'Part of the code or name of either account, case and marks ignored',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(MISA_ACCOUNT_QUERY_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({ enum: EMisaAccountFilter, description: 'Left out: every row' })
  @IsOptional()
  @IsEnum(EMisaAccountFilter)
  show?: EMisaAccountFilter;
}
