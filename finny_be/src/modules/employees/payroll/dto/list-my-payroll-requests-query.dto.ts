import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { ListPayrollRequestsQueryDto } from './list-payroll-requests-query.dto';

/** The requests of one of the caller's own records, by state when asked. */
export class ListMyPayrollRequestsQueryDto extends ListPayrollRequestsQueryDto {
  @ApiProperty({ format: 'uuid', description: "A record linked to the caller's own account" })
  @IsUUID()
  employeeId!: string;
}
