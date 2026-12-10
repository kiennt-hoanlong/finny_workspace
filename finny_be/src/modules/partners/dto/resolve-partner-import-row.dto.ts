import { EPartnerImportRowAction, PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

const { UseExisting, Skip } = EPartnerImportRowAction;

/** One of the three buttons of a row waiting for a choice (UC 4.6 step 6). */
export class ResolvePartnerImportRowDto {
  @ApiProperty({ enum: EPartnerImportRowAction })
  @IsEnum(EPartnerImportRowAction)
  action!: EPartnerImportRowAction;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'USE_EXISTING: the partner chosen, one of the suggestions the row shows.',
  })
  @ValidateIf((input: ResolvePartnerImportRowDto) => input.action === UseExisting)
  @IsUUID()
  partnerId?: string;

  @ApiPropertyOptional({
    description:
      'USE_EXISTING of an inactive partner: `true` makes it active again (QT-22 g). Without it ' +
      'the choice is refused with PARTNER_INACTIVE.',
  })
  @IsOptional()
  @IsBoolean()
  reactivate?: boolean;

  @ApiPropertyOptional({
    maxLength: PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH,
    description: 'SKIP: why the row is left out, required.',
  })
  @ValidateIf((input: ResolvePartnerImportRowDto) => input.action === Skip)
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH)
  reason?: string;
}
