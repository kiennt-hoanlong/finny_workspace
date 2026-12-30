import {
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  IPartnerHistoryChange,
  IPartnerHistoryEntry,
  TRecordHistoryValue,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptions } from '@nestjs/swagger';

const VALUE: ApiPropertyOptions = {
  oneOf: [{ type: 'string' }, { type: 'boolean' }],
  nullable: true,
  description:
    'A related record by its name as it is now; a number of a person by its last 4 digits; a kind, a source, a status and the category of a file as their enum. Null: empty',
};

/** A field that changed (table "Trường", "Trước", "Sau" of UC 4.3). */
export class PartnerHistoryChangeResponseDto implements IPartnerHistoryChange {
  @ApiProperty({ enum: EPartnerHistoryField })
  field!: EPartnerHistoryField;

  @ApiProperty(VALUE)
  before!: TRecordHistoryValue;

  @ApiProperty(VALUE)
  after!: TRecordHistoryValue;
}

/** A row of "Lịch sử thay đổi" of a partner (UC 4.3 step 3). */
export class PartnerHistoryEntryResponseDto implements IPartnerHistoryEntry {
  @ApiProperty({ description: 'Unique in the answer; the first one is what `upTo` takes' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  occurredAt!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Empty when the system acted' })
  actorName!: string | null;

  @ApiProperty({ enum: EPartnerHistoryAct })
  act!: EPartnerHistoryAct;

  @ApiProperty({ enum: EPartnerHistorySubject })
  subject!: EPartnerHistorySubject;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'The number of the bank account, the alias, or the name of the file; null for the others',
  })
  subjectName!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'What a company set for the partner: that company, by its name as it is now',
  })
  companyName!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The creation of a partner an import added: the file or the outside system',
    example: 'DanhBaDoiTac-MISA.xlsx',
  })
  importName!: string | null;

  @ApiProperty({
    type: [PartnerHistoryChangeResponseDto],
    nullable: true,
    description: 'Null when the caller has no View cell at the company the setting belongs to',
  })
  changes!: PartnerHistoryChangeResponseDto[] | null;
}
