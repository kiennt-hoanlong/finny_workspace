import {
  ISaveProjectInput,
  IUpdateProjectInput,
  PROJECT_CODE_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsISO8601, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { IsInstant } from '../../../common/decorators/is-instant.decorator';
import { trimText } from '../../../common/dto/transforms';

const CALENDAR_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A calendar day that exists, `yyyy-mm-dd`; left out or `null` is no date. */
const OptionalCalendarDay = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: String, format: 'date', nullable: true, description }),
    IsOptional(),
    Matches(CALENDAR_DAY_PATTERN),
    IsISO8601({ strict: true }),
  );

/** "Thêm dự án", and "Sửa" with the version it was made on (Bảng 4.15). The status is never sent: it has routes of its own. */
export class SaveProjectDto implements ISaveProjectInput {
  @ApiProperty({ maxLength: PROJECT_CODE_MAX_LENGTH, example: 'DA-2027-01' })
  @Transform(trimText)
  @IsString()
  @MaxLength(PROJECT_CODE_MAX_LENGTH)
  code!: string;

  @ApiProperty({ maxLength: PROJECT_NAME_MAX_LENGTH, example: 'Cổng thanh toán' })
  @Transform(trimText)
  @IsString()
  @MaxLength(PROJECT_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Empty: internal' })
  @IsOptional()
  @IsUUID()
  customerPartnerId!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  managerUserId!: string | null;

  @OptionalCalendarDay('Ngày bắt đầu')
  startDate!: string | null;

  @OptionalCalendarDay('Ngày kết thúc, not before the start')
  endDate!: string | null;
}

export class UpdateProjectDto extends SaveProjectDto implements IUpdateProjectInput {
  @ApiProperty({ format: 'date-time', description: '`updatedAt` of the project as it was read' })
  @IsInstant()
  expectedUpdatedAt!: string;
}
