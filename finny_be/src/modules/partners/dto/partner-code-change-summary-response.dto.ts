import { EPartnerCodeChangeStatus, IPartnerCodeChangeSummary } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { UserRefResponseDto } from './user-ref-response.dto';

/** A row of "Yêu cầu đổi mã" on the page of a partner (UC 4.3 step 1). */
export class PartnerCodeChangeSummaryResponseDto implements IPartnerCodeChangeSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'DT00126' })
  oldCode!: string;

  @ApiProperty({ example: 'DT00200' })
  newCode!: string;

  @ApiProperty({ type: UserRefResponseDto })
  submittedBy!: UserRefResponseDto;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;

  @ApiProperty({ enum: EPartnerCodeChangeStatus })
  status!: EPartnerCodeChangeStatus;
}
