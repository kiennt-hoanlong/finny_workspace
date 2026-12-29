import {
  IConfirmPartnerMergeInput,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

export class ConfirmPartnerMergeDto implements IConfirmPartnerMergeInput {
  @ApiProperty({
    format: 'uuid',
    description: 'One of the pair: the other one is merged into it.',
  })
  @IsUUID()
  keepPartnerId!: string;

  @ApiProperty({
    maxLength: PARTNER_CODE_MAX_LENGTH,
    example: 'DT00131',
    description:
      'The code of the partner merged, as typed: it must match, in whatever case and with spaces ' +
      'around it or not.',
  })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_CODE_MAX_LENGTH)
  typedCode!: string;

  @ApiPropertyOptional({
    maxLength: PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH,
    description:
      'Required when the two partners have different tax codes (`identityMismatches`). ' +
      'Blank is no note.',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH)
  verificationNote?: string;
}
