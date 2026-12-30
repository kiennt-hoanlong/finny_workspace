import { IPartnerUsage } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

export class PartnerUsageResponseDto implements IPartnerUsage {
  @ApiProperty({
    description:
      'An entry in the books names the partner, or one merged into it. Changing its name, its ' +
      'kind, isForeign or its tax code then takes a reason (QT-26 a, b).',
  })
  hasPostedEntry!: boolean;
}
