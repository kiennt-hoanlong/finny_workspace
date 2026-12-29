import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';

/** "Hủy nghỉ việc" and "Hủy làm việc lại" send the reading of the page they were pressed on. */
export class EmployeeVersionQueryDto {
  @ApiProperty({
    format: 'date-time',
    description: '`updatedAt` of the record the page read: a newer one is refused',
  })
  @IsISO8601({ strict: true })
  updatedAt!: string;
}
