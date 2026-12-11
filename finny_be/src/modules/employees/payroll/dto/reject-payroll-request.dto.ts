import { IRejectPayrollRequestInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class RejectPayrollRequestDto implements IRejectPayrollRequestInput {
  @ApiProperty({ description: 'Required (D3a)', maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason!: string;
}
