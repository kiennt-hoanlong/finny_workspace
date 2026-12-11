import { EPayrollRequestStatus } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export class ListPayrollRequestsQueryDto {
  @ApiPropertyOptional({ enum: EPayrollRequestStatus })
  @IsOptional()
  @IsIn(Object.values(EPayrollRequestStatus))
  status?: EPayrollRequestStatus;
}
