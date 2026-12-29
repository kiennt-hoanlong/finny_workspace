import { IPartnerCodeCheck, PARTNER_CODE_MAX_LENGTH } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodeField } from './partner-fields';

/** Query of `GET /partners/code-check`. */
export class PartnerCodeCheckQueryDto {
  @CodeField(PARTNER_CODE_MAX_LENGTH, 'DT00125')
  code!: string;
}

export class PartnerCodeCheckResponseDto implements IPartnerCodeCheck {
  @ApiProperty({ description: 'The code asked about, trimmed and in upper case.' })
  code!: string;

  @ApiProperty({
    description:
      'A partner carries the code, a merged or a deleted one included, or carried it before a ' +
      'code change (QT-01).',
  })
  isTaken!: boolean;
}
