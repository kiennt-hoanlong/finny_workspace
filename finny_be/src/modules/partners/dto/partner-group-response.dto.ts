import { ApiProperty } from '@nestjs/swagger';
import { IPartnerGroupView } from '../partner-group.view';

/** `IPartnerGroupView` as a class, so Swagger can describe it. */
export class PartnerGroupResponseDto implements IPartnerGroupView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'VPP' })
  code!: string;

  @ApiProperty({ example: 'Văn phòng phẩm' })
  name!: string;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty({ description: 'Partners in the group, active or not; the merged ones left out.' })
  partnerCount!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}
