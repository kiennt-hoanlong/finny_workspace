import { IAddPartnerAliasInput, PARTNER_NAME_MAX_LENGTH } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

export class AddPartnerAliasDto implements IAddPartnerAliasInput {
  @ApiProperty({
    maxLength: PARTNER_NAME_MAX_LENGTH,
    example: 'Cty Minh An',
    description:
      'A name the partner already carries, as its name or an alias (case and spaces ignored), changes nothing.',
  })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_NAME_MAX_LENGTH)
  name!: string;
}
