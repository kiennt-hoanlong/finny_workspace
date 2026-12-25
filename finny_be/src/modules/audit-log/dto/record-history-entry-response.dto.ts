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
  description:
    'A related record by its name; a renamed role with its original name; a ratio as a percentage with two decimals',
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

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'An account raised with its parent: the code of that parent (FIN-02 QT-81 c)',
  })
  followedCode!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'A role assigned to or removed from a user: the company, by its name as it is now',
  })
  companyName!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'A cell of the matrix of a role switched on or off',
  })
  permissionCode!: string | null;
}
