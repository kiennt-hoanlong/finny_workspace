import { ACCOUNT_NAME_MAX_LENGTH } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { trimTextOrNull } from '../../../common/dto/transforms';

/** Bảng 4.2 rows 11 to 18: switches of the create and update forms. */
export class AccountSwitchesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  tracksPartner?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  tracksForeignCurrency?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requiresEmployee?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requiresDepartment?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requiresProject?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requiresExpenseItem?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requiresCashSource?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isForeignMonetaryItem?: boolean;

  @ApiPropertyOptional({ maxLength: ACCOUNT_NAME_MAX_LENGTH, nullable: true })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(ACCOUNT_NAME_MAX_LENGTH)
  nameEn?: string | null;
}
