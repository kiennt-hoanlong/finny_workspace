import { EPayrollRequestStatus, IPayrollRequestFilter } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { parseBooleanFlag } from '../../../../common/dto/transforms';

export class ListPayrollRequestsQueryDto implements IPayrollRequestFilter {
  @ApiPropertyOptional({ enum: EPayrollRequestStatus })
  @IsOptional()
  @IsIn(Object.values(EPayrollRequestStatus))
  status?: EPayrollRequestStatus;

  @ApiPropertyOptional({ description: 'Only the requests labelled "Thiếu tệp" (QT-44.2 f)' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isMissingFile?: boolean;
}
