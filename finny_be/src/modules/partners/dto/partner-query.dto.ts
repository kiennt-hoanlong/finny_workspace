import {
  EPartnerKind,
  EPartnerSort,
  EPartnerSource,
  EPartnerStatus,
  ESortDirection,
  IPartnerListQuery,
  PARTNER_DAY_PATTERN,
  PARTNER_SEARCH_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
  TPartnerExportQuery,
} from '@finny/shared';
import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { parseBooleanFlag, trimText } from '../../../common/dto/transforms';
import { toTaxCode } from './partner-fields';

/** Filters of `GET /partners`, which all apply together, and the order of its results. */
export class PartnerQueryDto extends PaginationQueryDto implements IPartnerListQuery {
  @ApiPropertyOptional({
    enum: EPartnerSort,
    default: EPartnerSort.Code,
    description:
      'The names go in the order of the Vietnamese alphabet, partners of one name in the order ' +
      'of their codes (UC 4.1 bước 1).',
  })
  @IsOptional()
  @IsEnum(EPartnerSort)
  sort?: EPartnerSort;

  @ApiPropertyOptional({ enum: ESortDirection, default: ESortDirection.Asc })
  @IsOptional()
  @IsEnum(ESortDirection)
  direction?: ESortDirection;

  @ApiPropertyOptional({
    maxLength: PARTNER_SEARCH_MAX_LENGTH,
    description:
      'Part of the code, an old code, the name, the short name, an alias or the tax code, case ' +
      'and Vietnamese marks ignored. Whoever may edit partners also finds them by an ID number, ' +
      'a bank account, a phone or an email (UC 4.1 bước 3).',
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

  @ApiPropertyOptional({
    format: 'date',
    example: '2027-01-01',
    description: '"Ngày tạo": a day in Vietnam. Partners created on that day or later.',
  })
  @IsOptional()
  @Matches(PARTNER_DAY_PATTERN, { message: '$property must be a day written yyyy-mm-dd' })
  @IsISO8601({ strict: true })
  createdFrom?: string;

  @ApiPropertyOptional({
    format: 'date',
    example: '2027-01-31',
    description: '"Ngày tạo": a day in Vietnam. Partners created on that day or earlier.',
  })
  @IsOptional()
  @Matches(PARTNER_DAY_PATTERN, { message: '$property must be a day written yyyy-mm-dd' })
  @IsISO8601({ strict: true })
  createdTo?: string;
}

/** Filters of `POST /partners/export` (QT-36 a): those of the list, without its pages and order. */
export class PartnerExportQueryDto
  extends OmitType(PartnerQueryDto, ['page', 'limit', 'sort', 'direction'] as const)
  implements TPartnerExportQuery {}
