import { EEmployeeWarning, IRecordResignationInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsIn, IsISO8601, IsOptional, Matches } from 'class-validator';

/** The last working day (QT-43 b), and the warnings already accepted (N1c, steps 2 and 3). */
export class RecordResignationDto implements IRecordResignationInput {
  @ApiProperty({ format: 'date' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  date!: string;

  @ApiProperty({ enum: Object.values(EEmployeeWarning), isArray: true, required: false })
  @IsOptional()
  @IsArray()
  @IsIn(Object.values(EEmployeeWarning), { each: true })
  acknowledged: EEmployeeWarning[] = [];

  /** Left out by a page loaded before this field existed: its save goes through. */
  @ApiProperty({
    format: 'date-time',
    required: false,
    description: '`updatedAt` of the record the page read: a newer one is refused',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  updatedAt?: string;
}
