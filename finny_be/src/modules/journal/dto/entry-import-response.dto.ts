import {
  EEntryImportAskCode,
  EEntryImportColumn,
  EEntryImportFaultCode,
  EEntryImportMarkCode,
  EEntryImportMergeRefusal,
  EEntryImportReminderCode,
  EEntryImportUnkeptReason,
  EEntrySide,
  IEntryImportAccountAsk,
  IEntryImportAskRow,
  IEntryImportCheckRef,
  IEntryImportDuplicate,
  IEntryImportDuplicateDraft,
  IEntryImportErrorFile,
  IEntryImportErrorRow,
  IEntryImportMatchedAccount,
  IEntryImportReview,
  IEntryImportSkippedDocument,
  IEntryImportUnkeptChoice,
  IEntryImportUnusedValue,
  TEntryImportFault,
  TEntryImportMark,
  TEntryImportParams,
  TEntryImportReminder,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

/** The DTOs below only document the routes of the catch-up entry imports for Swagger. */

export class EntryImportCheckRefResponseDto implements IEntryImportCheckRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'so-nhat-ky-chung-07-2025.xlsx' })
  fileName!: string;
}

/** Something said of one row, as Excel numbers it. */
class EntryImportFindingDto {
  @ApiProperty({ example: 2 })
  rowNo!: number;

  @ApiProperty({ type: Object, additionalProperties: true, description: 'What the text quotes' })
  params!: TEntryImportParams;
}

class EntryImportFaultDto extends EntryImportFindingDto implements TEntryImportFault {
  @ApiProperty({ enum: Object.values(EEntryImportFaultCode) })
  code!: EEntryImportFaultCode;
}

class EntryImportReminderDto extends EntryImportFindingDto implements TEntryImportReminder {
  @ApiProperty({ enum: Object.values(EEntryImportReminderCode) })
  code!: EEntryImportReminderCode;
}

class EntryImportMarkDto extends EntryImportFindingDto implements TEntryImportMark {
  @ApiProperty({ enum: Object.values(EEntryImportMarkCode) })
  code!: EEntryImportMarkCode;
}

class EntryImportAskRowDto implements IEntryImportAskRow {
  @ApiProperty({ example: 2 })
  rowNo!: number;

  @ApiProperty({ enum: Object.values(EEntrySide) })
  side!: EEntrySide;

  @ApiProperty({ type: String, nullable: true, example: 'PC00001' })
  documentNumber!: string | null;

  @ApiProperty()
  amount!: number;

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'Of this row alone; `null` when it goes to that of its line',
  })
  account!: CodedRefResponseDto | null;
}

class EntryImportAccountAskDto implements IEntryImportAccountAsk {
  @ApiProperty({ enum: Object.values(EEntryImportAskCode) })
  code!: EEntryImportAskCode;

  @ApiProperty({ type: String, nullable: true, example: '333' })
  accountCode!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Of an old account' })
  accountName!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '33311' })
  suggestedCode!: string | null;

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'Chosen for all its rows',
  })
  account!: CodedRefResponseDto | null;

  @ApiProperty({ type: [EntryImportAskRowDto] })
  rows!: EntryImportAskRowDto[];

  @ApiProperty()
  isAnswered!: boolean;
}

class EntryImportMatchedAccountDto implements IEntryImportMatchedAccount {
  @ApiProperty({ example: '1121' })
  misaAccountCode!: string;

  @ApiProperty({ type: String, nullable: true })
  accountName!: string | null;

  @ApiProperty({ type: CodedRefResponseDto, description: 'Of the table, or chosen in its place' })
  account!: CodedRefResponseDto;

  @ApiProperty({ type: [EntryImportAskRowDto] })
  rows!: EntryImportAskRowDto[];
}

class EntryImportDuplicateDraftDto implements IEntryImportDuplicateDraft {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true, description: '`null`: typed by hand' })
  importFileName!: string | null;

  @ApiProperty({ format: 'date' })
  documentDate!: string;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty({ type: Number, nullable: true, description: '`null` when the pay is masked' })
  totalAmount!: number | null;

  @ApiProperty({
    enum: Object.values(EEntryImportMergeRefusal),
    nullable: true,
    description: 'Why no row can be added to it',
  })
  refusal!: EEntryImportMergeRefusal | null;
}

class EntryImportDuplicateDto implements IEntryImportDuplicate {
  @ApiProperty({ example: 2 })
  rowNo!: number;

  @ApiProperty({ example: 'PC00001' })
  documentNumber!: string;

  @ApiProperty({ example: 'Phiếu chi' })
  voucherTypeName!: string;

  @ApiProperty({ example: 2025 })
  year!: number;

  @ApiProperty({ format: 'date', description: 'Of the entry the file would make' })
  documentDate!: string;

  @ApiProperty({ format: 'date', description: 'Of the entry the file would make' })
  postingDate!: string;

  @ApiProperty({ type: [String], example: ['BT-2025-00001'] })
  postedEntryNumbers!: string[];

  @ApiProperty({ type: [EntryImportDuplicateDraftDto] })
  drafts!: EntryImportDuplicateDraftDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  mergedInto!: string | null;
}

class EntryImportUnkeptChoiceDto implements IEntryImportUnkeptChoice {
  @ApiProperty({ enum: Object.values(EEntryImportUnkeptReason) })
  reason!: EEntryImportUnkeptReason;

  @ApiProperty({ example: '333' })
  misaAccountCode!: string;

  @ApiProperty({ type: String, nullable: true, example: '33311' })
  accountCode!: string | null;

  @ApiProperty({ type: String, nullable: true })
  companyName!: string | null;
}

class EntryImportUnusedRowDto {
  @ApiProperty({ example: 2 })
  rowNo!: number;

  @ApiProperty()
  value!: string;
}

class EntryImportUnusedValueDto implements IEntryImportUnusedValue {
  @ApiProperty({ enum: Object.values(EEntryImportColumn) })
  column!: EEntryImportColumn;

  @ApiProperty({ type: [String], example: ['6421'] })
  accountCodes!: string[];

  @ApiProperty({ type: [EntryImportUnusedRowDto] })
  rows!: EntryImportUnusedRowDto[];
}

export class EntryImportSkippedDocumentDto implements IEntryImportSkippedDocument {
  @ApiProperty({ type: String, nullable: true, example: 'PC00003' })
  documentNumber!: string | null;

  @ApiProperty({ type: [Number], example: [3, 4] })
  rowNos!: number[];

  @ApiProperty({ type: [EntryImportFaultDto] })
  faults!: EntryImportFaultDto[];

  @ApiProperty({
    type: Number,
    nullable: true,
    description: '`null` when a row has no amount to add, or the pay is masked',
  })
  totalAmount!: number | null;
}

class EntryImportReviewDto implements IEntryImportReview {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'so-nhat-ky-chung-07-2025.xlsx' })
  fileName!: string;

  @ApiProperty({ type: String, nullable: true, example: '2025-07' })
  fromMonth!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '2025-07' })
  toMonth!: string | null;

  @ApiProperty()
  rowCount!: number;

  @ApiProperty()
  documentCount!: number;

  @ApiProperty({ description: 'The drafts the file makes as things are' })
  entryCount!: number;

  @ApiProperty({ type: [EntryImportAccountAskDto] })
  asks!: EntryImportAccountAskDto[];

  @ApiProperty({ type: [EntryImportMatchedAccountDto] })
  matches!: EntryImportMatchedAccountDto[];

  @ApiProperty({ type: [EntryImportDuplicateDto] })
  duplicates!: EntryImportDuplicateDto[];

  @ApiProperty({ description: 'Of the entries behind `duplicates`: for `POST /entry-imports`' })
  duplicatesKey!: string;

  @ApiProperty({ type: [EntryImportReminderDto] })
  reminders!: EntryImportReminderDto[];

  @ApiProperty({ type: [EntryImportUnkeptChoiceDto] })
  unkeptChoices!: EntryImportUnkeptChoiceDto[];

  @ApiProperty({ type: [EntryImportUnusedValueDto] })
  unusedValues!: EntryImportUnusedValueDto[];

  @ApiProperty({ type: [EntryImportMarkDto] })
  marks!: EntryImportMarkDto[];

  @ApiProperty({ type: [EntryImportSkippedDocumentDto] })
  skipped!: EntryImportSkippedDocumentDto[];
}

export class EntryImportCheckAnswerResponseDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The import made of the file already, `review` being `null` then',
  })
  entryImportId!: string | null;

  @ApiProperty({ type: EntryImportReviewDto, nullable: true })
  review!: EntryImportReviewDto | null;
}

class EntryImportErrorRowDto implements IEntryImportErrorRow {
  @ApiProperty({ example: 4 })
  rowNo!: number;

  @ApiProperty({
    type: 'array',
    items: { oneOf: [{ type: 'string' }, { type: 'number' }], nullable: true },
    description: 'Of the columns of the template, in its order',
  })
  cells!: (string | number | null)[];
}

export class EntryImportErrorFileResponseDto implements IEntryImportErrorFile {
  @ApiProperty({ example: 'so-nhat-ky-chung-07-2025.xlsx' })
  fileName!: string;

  @ApiProperty({ type: [EntryImportSkippedDocumentDto] })
  skipped!: EntryImportSkippedDocumentDto[];

  @ApiProperty({ type: [EntryImportErrorRowDto] })
  rows!: EntryImportErrorRowDto[];
}
