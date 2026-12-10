import { IRemovePartnerAliasInput, PARTNER_NAME_MAX_LENGTH } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

export class RemovePartnerAliasDto implements IRemovePartnerAliasInput {
  @ApiProperty({
    maxLength: PARTNER_NAME_MAX_LENGTH,
    example: 'Cty Minh An',
    description: 'The alias to remove, as the partner lists it (case and spaces ignored).',
  })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_NAME_MAX_LENGTH)
  name!: string;
}
