import {
  ICreatePartnerCodeChangeInput,
  PARTNER_CODE_CHANGE_REASON_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';
import { CodeField } from './partner-fields';

export class CreatePartnerCodeChangeDto implements ICreatePartnerCodeChangeInput {
  /**
   * Not the partner's current code, nor a code another partner carries or carried (QT-01). The
   * partner's own old code is fine (UC 4.10 3a).
   */
  @CodeField(PARTNER_CODE_MAX_LENGTH, 'DT00200')
  newCode!: string;

  @ApiProperty({
    maxLength: PARTNER_CODE_CHANGE_REASON_MAX_LENGTH,
    example: 'Khớp mã bên MISA',
    description: 'Required (UC 4.10 3b).',
  })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_CODE_CHANGE_REASON_MAX_LENGTH)
  reason!: string;
}
