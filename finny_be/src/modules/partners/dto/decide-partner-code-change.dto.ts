import {
  IApprovePartnerCodeChangeInput,
  IRejectPartnerCodeChangeInput,
  PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

export class ApprovePartnerCodeChangeDto implements IApprovePartnerCodeChangeInput {
  @ApiProperty({
    enum: PARTNER_CODE_CHANGE_STEP_ROLES,
    description:
      'The step the caller saw waiting. When another step waits by then, the answer is ' +
      '`PARTNER_CODE_CHANGE_DECIDED`: a page left open does not decide the step after it.',
  })
  @IsIn(PARTNER_CODE_CHANGE_STEP_ROLES)
  role!: TPartnerCodeChangeStepRole;
}

export class RejectPartnerCodeChangeDto
  extends ApprovePartnerCodeChangeDto
  implements IRejectPartnerCodeChangeInput
{
  @ApiProperty({
    maxLength: PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH,
    example: 'Mã DT00210 đã dành cho nhóm khách hàng xuất khẩu',
    description: 'Required (UC 4.10 4a).',
  })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH)
  reason!: string;
}
