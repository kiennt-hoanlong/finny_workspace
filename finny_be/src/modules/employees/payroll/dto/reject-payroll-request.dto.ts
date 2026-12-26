import { IRejectPayrollRequestInput, PAYROLL_REJECT_REASON_MAX_LENGTH } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

/** Bảng 4.8b row 10. An empty reason is answered by the service (D3a). */
export class RejectPayrollRequestDto implements IRejectPayrollRequestInput {
  @ApiProperty({ description: 'Required (D3a)', maxLength: PAYROLL_REJECT_REASON_MAX_LENGTH })
  @IsString()
  @MaxLength(PAYROLL_REJECT_REASON_MAX_LENGTH)
  reason!: string;
}
