import {
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  IPartnerListQuery,
  PARTNER_SEARCH_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { parseBooleanFlag, trimText } from '../../../common/dto/transforms';
import { toTaxCode } from './partner-fields';

/** Filters of `GET /partners`. They all apply together; results are in the order of their codes. */
export class PartnerQueryDto extends PaginationQueryDto implements IPartnerListQuery {
  @ApiPropertyOptional({
    maxLength: PARTNER_SEARCH_MAX_LENGTH,
    description:
      'Part of the code, the name, the short name, an alias or the tax code, case ignored.',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(PARTNER_SEARCH_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({
    maxLength: PARTNER_TAX_CODE_MAX_LENGTH,
    description: 'A whole tax code: the partners that already carry it.',
  })
  @IsOptional()
  @Transform(toTaxCode)
  @IsString()
  @MaxLength(PARTNER_TAX_CODE_MAX_LENGTH)
  taxCode?: string;

  @ApiPropertyOptional({ enum: EPartnerKind })
  @IsOptional()
  @IsEnum(EPartnerKind)
  kind?: EPartnerKind;

  @ApiPropertyOptional({
    enum: EPartnerStatus,
    description: 'Left out: every status, merged partners included.',
  })
  @IsOptional()
  @IsEnum(EPartnerStatus)
  status?: EPartnerStatus;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isCustomer?: boolean;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isSupplier?: boolean;

  @ApiPropertyOptional({ format: 'uuid', description: 'Partners in this group.' })
  @IsOptional()
  @IsUUID('all')
  groupId?: string;

  @ApiPropertyOptional({
    type: Boolean,
    description:
      '`true`: only partners that are one of our own companies. `false`: only the others.',
  })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isInternal?: boolean;

  @ApiPropertyOptional({
    type: Boolean,
    description: '`false`: leaves out merged partners, as a picker does. `true`: only those.',
  })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isMerged?: boolean;

  @ApiPropertyOptional({ enum: EPartnerSource })
  @IsOptional()
  @IsEnum(EPartnerSource)
  source?: EPartnerSource;
}
