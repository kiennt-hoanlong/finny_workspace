import {
  ERecordFileCategory,
  IRecordFileDescription,
  RECORD_FILE_NOTE_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, ValidateIf } from 'class-validator';
import { NullableTextField } from '../../../common/dto/form-fields';

/** What a person says of a file attached to a record (FIN-21 UC-05, "Thông tin lưu" rows 2 and 3). */
export class RecordFileDescriptionDto implements IRecordFileDescription {
  @ApiProperty({ enum: ERecordFileCategory, nullable: true, description: '"Loại hồ sơ"' })
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsEnum(ERecordFileCategory)
  category!: ERecordFileCategory | null;

  @NullableTextField(RECORD_FILE_NOTE_MAX_LENGTH)
  note!: string | null;
}
