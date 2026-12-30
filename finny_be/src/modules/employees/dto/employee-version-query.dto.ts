import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional } from 'class-validator';

/** "Hủy nghỉ việc" and "Hủy làm việc lại" send the reading of the page they were pressed on. */
export class EmployeeVersionQueryDto {
  /** Left out by a page loaded before this field existed: its save goes through. */
  @ApiPropertyOptional({
    format: 'date-time',
    description: '`updatedAt` of the record the page read: a newer one is refused',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  updatedAt?: string;
}
