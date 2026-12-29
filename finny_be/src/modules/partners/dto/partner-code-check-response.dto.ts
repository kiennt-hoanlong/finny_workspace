import { IPartnerCodeCheck } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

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
