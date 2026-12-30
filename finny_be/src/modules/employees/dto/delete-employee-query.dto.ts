import { EEmployeeWarning } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';
import { toList } from '../../../common/dto/transforms';

/** The delete asks first (X1): sent again with `acknowledged=EMPLOYEE_DELETE_IRREVERSIBLE`. */
export class DeleteEmployeeQueryDto {
  @ApiPropertyOptional({ enum: [EEmployeeWarning.DeleteIrreversible] })
  @IsOptional()
  @Transform(toList)
  @IsIn([EEmployeeWarning.DeleteIrreversible], { each: true })
  acknowledged: string[] = [];
}
