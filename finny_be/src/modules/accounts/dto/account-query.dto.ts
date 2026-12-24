import {
  ACCOUNT_QUERY_MAX_LENGTH,
  EAccountType,
  ECatalogStatusFilter,
  IAccountListFilter,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { parseBooleanFlag, trimText } from '../../../common/dto/transforms';

/** Search and filters of the chart (UC 4.1 bước 3, 4). They all apply together. */
export class AccountQueryDto implements IAccountListFilter {
  @ApiPropertyOptional({
    maxLength: ACCOUNT_QUERY_MAX_LENGTH,
    description: 'Part of the code, the name or the English name, case and marks ignored',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(ACCOUNT_QUERY_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({ enum: EAccountType })
  @IsOptional()
  @IsEnum(EAccountType)
  type?: EAccountType;

  @ApiPropertyOptional({
    enum: ECatalogStatusFilter,
    description: 'Left out: active accounts only',
  })
  @IsOptional()
  @IsEnum(ECatalogStatusFilter)
  status?: ECatalogStatusFilter;

  @ApiPropertyOptional({ description: '"Được hạch toán" at the working company' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isPostable?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  postingLocked?: boolean;

  @ApiPropertyOptional({ description: 'Only the own accounts of the working company' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  ownOnly?: boolean;
}
