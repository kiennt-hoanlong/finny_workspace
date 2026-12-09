import {
  ICreatePartnerGroupInput,
  PARTNER_GROUP_CODE_MAX_LENGTH,
  PARTNER_GROUP_NAME_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';
import { CodeField } from './partner-fields';

export class CreatePartnerGroupDto implements ICreatePartnerGroupInput {
  @CodeField(PARTNER_GROUP_CODE_MAX_LENGTH, 'VPP')
  code!: string;

  @ApiProperty({ maxLength: PARTNER_GROUP_NAME_MAX_LENGTH, example: 'Văn phòng phẩm' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_GROUP_NAME_MAX_LENGTH)
  name!: string;
}
