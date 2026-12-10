import {
  ERecordHistoryChange,
  ERecordHistoryField,
  IRecordHistoryEntry,
  TRecordHistoryValue,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptions } from '@nestjs/swagger';

const VALUE: ApiPropertyOptions = {
  oneOf: [{ type: 'string' }, { type: 'boolean' }],
  nullable: true,
  description: 'A related record by its name; a ratio as a percentage with two decimals',
};

export class RecordHistoryEntryResponseDto implements IRecordHistoryEntry {
  @ApiProperty({ description: 'Unique in the answer' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  occurredAt!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Empty when the system acted' })
  actorName!: string | null;

  @ApiProperty({ enum: ERecordHistoryChange })
  change!: ERecordHistoryChange;

  @ApiProperty({ enum: ERecordHistoryField, nullable: true })
  field!: ERecordHistoryField | null;

  @ApiProperty(VALUE)
  before!: TRecordHistoryValue;

  @ApiProperty(VALUE)
  after!: TRecordHistoryValue;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The creation of a department: the name of its parent as it is now',
  })
  parentName!: string | null;
}
