import { EEmployeeWarning, IRehireInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsIn, IsISO8601, IsOptional } from 'class-validator';
import { NullableDayField, PersonalNumberField } from './employee-form-fields';

/**
 * "Làm việc lại" or "Sửa ngày nghỉ ghi nhầm" (QT-23.4, QT-23.4a). The date is answered by the
 * service (L1a); a record whose numbers were erased needs its citizen id again (QT-21b f). `acknowledged`: the
 * questions already accepted (step 2).
 */
export class RehireDto implements IRehireInput {
  @NullableDayField('The day the record works again; `null` with a mistaken resignation')
  date!: string | null;

  @ApiProperty()
  @IsBoolean()
  isResignationMistaken!: boolean;

  @PersonalNumberField()
  citizenId!: string | null;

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
