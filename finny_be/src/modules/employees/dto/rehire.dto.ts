import { IRehireInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsISO8601 } from 'class-validator';
import { NullableDayField, PersonalNumberField } from './employee-form-fields';

/**
 * "Làm việc lại" or "Sửa ngày nghỉ ghi nhầm" (QT-23.4, QT-23.4a). The date is answered by the
 * service (L1a); a record whose numbers were erased needs its citizen id again (QT-21b f).
 */
export class RehireDto implements IRehireInput {
  @NullableDayField('The day the record works again; `null` with a mistaken resignation')
  date!: string | null;

  @ApiProperty()
  @IsBoolean()
  isResignationMistaken!: boolean;

  @PersonalNumberField()
  citizenId!: string | null;

  @ApiProperty({
    format: 'date-time',
    description: '`updatedAt` of the record the page read: a newer one is refused',
  })
  @IsISO8601({ strict: true })
  updatedAt!: string;
}
