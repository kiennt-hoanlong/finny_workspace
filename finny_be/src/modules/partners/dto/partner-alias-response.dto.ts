import { EPartnerAliasSource, IPartnerAlias } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { UserRefResponseDto } from './user-ref-response.dto';

/** A row of "Tên gọi khác" (UC 4.3 step 5). */
export class PartnerAliasResponseDto implements IPartnerAlias {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Cty Thiết bị An Phú' })
  name!: string;

  @ApiProperty({ enum: EPartnerAliasSource, description: 'Only one of USED is taken off by hand' })
  source!: EPartnerAliasSource;

  @ApiProperty({ type: UserRefResponseDto })
  createdBy!: UserRefResponseDto;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}
