import { ApiProperty } from '@nestjs/swagger';
import { IPartnerDuplicateGroupView } from '../partner.view';
import { PartnerResponseDto } from './partner-response.dto';

/** `IPartnerDuplicateGroupView` as a class, so Swagger can describe it. */
export class PartnerDuplicateGroupResponseDto implements IPartnerDuplicateGroupView {
  @ApiProperty({ example: '0309876543' })
  taxCode!: string;

  @ApiProperty({
    type: [PartnerResponseDto],
    description: 'Two or more, merged partners left out, in the order of their codes.',
  })
  partners!: PartnerResponseDto[];
}
