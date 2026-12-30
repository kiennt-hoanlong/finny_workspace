import {
  EEntryImportStatus,
  EJournalEntryStatus,
  EMergedRowsState,
  ICancelledEntryImport,
  IEntryImport,
  IEntryImportDetail,
  IEntryImportIssue,
  IEntryImportListEntry,
  IEntryImportMergedDocument,
  IEntryImportMergeTarget,
  IEntryImportNumberRange,
  IEntryImportPosting,
  IEntryImportTakenInDocument,
  IMadeEntryImport,
  IPostedEntryImport,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';
import { EntryImportSkippedDocumentDto } from './entry-import-response.dto';
import { JournalIssueResponseDto } from './journal-entry-response.dto';

/** The DTOs below only document the routes of the imports made of catch-up entry files for Swagger. */

export class MadeEntryImportResponseDto implements IMadeEntryImport {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'so-nhat-ky-chung-07-2025.xlsx' })
  fileName!: string;

  @ApiProperty({ description: 'The drafts it made' })
  entryCount!: number;

  @ApiProperty({ description: 'Documents whose rows went into a draft that was there' })
  mergedCount!: number;

  @ApiProperty({ description: 'Documents left out' })
  skippedCount!: number;
}

export class EntryImportResponseDto implements IEntryImport {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'so-nhat-ky-chung-07-2025.xlsx' })
  fileName!: string;

  @ApiProperty({ type: String, nullable: true, example: '2025-07' })
  fromMonth!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '2025-07' })
  toMonth!: string | null;

  @ApiProperty({ type: UserRefResponseDto })
  createdBy!: UserRefResponseDto;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ enum: Object.values(EEntryImportStatus) })
  status!: EEntryImportStatus;

  @ApiProperty({ description: 'Entries it has now, cancelled and reversed ones too' })
  entryCount!: number;

  @ApiProperty({ description: 'Those still to be posted' })
  draftCount!: number;

  @ApiProperty({ description: 'Those in the books' })
  postedCount!: number;

  @ApiProperty()
  version!: number;
}

class EntryImportMergeTargetDto implements IEntryImportMergeTarget {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true, example: 'BT-2025-00012' })
  entryNumber!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'PC00001' })
  documentNumber!: string | null;

  @ApiProperty({ enum: Object.values(EJournalEntryStatus) })
  status!: EJournalEntryStatus;
}

class EntryImportMergedDocumentDto implements IEntryImportMergedDocument {
  @ApiProperty({ example: 'PC00001' })
  documentNumber!: string;

  @ApiProperty({ type: [Number], example: [2, 3] })
  rowNos!: number[];

  @ApiProperty({ type: Number, nullable: true, description: '`null` when the pay is masked' })
  totalAmount!: number | null;

  @ApiProperty({
    type: EntryImportMergeTargetDto,
    nullable: true,
    description: 'The entry that took the rows; `null` when it was deleted since',
  })
  entry!: EntryImportMergeTargetDto | null;

  @ApiProperty({ enum: Object.values(EMergedRowsState) })
  rowsState!: EMergedRowsState;
}

class EntryImportTakenInDocumentDto implements IEntryImportTakenInDocument {
  @ApiProperty({ type: String, nullable: true, example: 'PC00001' })
  documentNumber!: string | null;

  @ApiProperty({ example: 'so-nhat-ky-chung-07-2025-2.xlsx' })
  fileName!: string;
}

class EntryImportNumberRangeDto implements IEntryImportNumberRange {
  @ApiProperty({ example: 'BT-2025-00001' })
  first!: string;

  @ApiProperty({ example: 'BT-2025-00002' })
  last!: string;
}

export class EntryImportPostingResponseDto implements IEntryImportPosting {
  @ApiProperty()
  postedCount!: number;

  @ApiProperty({ type: [EntryImportNumberRangeDto], description: 'One a fiscal year' })
  entryNumbers!: EntryImportNumberRangeDto[];
}

export class PostedEntryImportResponseDto implements IPostedEntryImport {
  @ApiProperty({ type: EntryImportResponseDto, description: 'As it is now' })
  entryImport!: EntryImportResponseDto;

  @ApiProperty({
    type: EntryImportPostingResponseDto,
    nullable: true,
    description: '`null`: no draft could be posted',
  })
  posting!: EntryImportPostingResponseDto | null;
}

export class CancelledEntryImportResponseDto implements ICancelledEntryImport {
  @ApiProperty({ type: EntryImportResponseDto, description: 'As it is now' })
  entryImport!: EntryImportResponseDto;

  @ApiProperty({ description: 'Entries cancelled now' })
  cancelledCount!: number;
}

export class EntryImportIssueResponseDto implements IEntryImportIssue {
  @ApiProperty({ format: 'uuid' })
  entryId!: string;

  @ApiProperty({ type: String, nullable: true, example: 'PC00008' })
  documentNumber!: string | null;

  @ApiProperty({ example: 5, description: 'The row of the file at fault' })
  rowNo!: number;

  @ApiProperty({ type: String, nullable: true, description: 'The file, when it is another one' })
  fileName!: string | null;

  @ApiProperty({ type: JournalIssueResponseDto })
  issue!: JournalIssueResponseDto;
}

export class EntryImportDetailResponseDto
  extends EntryImportResponseDto
  implements IEntryImportDetail
{
  @ApiProperty()
  rowCount!: number;

  @ApiProperty({ description: 'Of the file, those left out and those merged included' })
  documentCount!: number;

  @ApiProperty({ type: Number, nullable: true, description: '`null` when the pay is masked' })
  totalAmount!: number | null;

  @ApiProperty({ description: 'It is about pay, which the reader may not see (QT-59 d)' })
  payrollMasked!: boolean;

  @ApiProperty({ type: [EntryImportSkippedDocumentDto] })
  skipped!: EntryImportSkippedDocumentDto[];

  @ApiProperty({ type: [EntryImportMergedDocumentDto] })
  merged!: EntryImportMergedDocumentDto[];

  @ApiProperty({
    type: [EntryImportTakenInDocumentDto],
    description: 'Rows of other files its entries took, which go with them',
  })
  takenIn!: EntryImportTakenInDocumentDto[];

  @ApiProperty({ description: 'A payroll file was imported for a month it owes pay for' })
  hasPayrollImport!: boolean;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  lastPostedBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastPostedAt!: string | null;

  @ApiProperty({ type: EntryImportPostingResponseDto, nullable: true })
  lastPosting!: EntryImportPostingResponseDto | null;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  cancelledBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  cancelledAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  cancelReason!: string | null;
}

export class EntryImportListEntryResponseDto implements IEntryImportListEntry {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 2, description: 'The first row of its document in the file' })
  rowNo!: number;

  @ApiProperty({ type: String, nullable: true, example: 'BT-2025-00001' })
  entryNumber!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'PC00001' })
  documentNumber!: string | null;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ type: Number, nullable: true, description: '`null` when the pay is masked' })
  totalAmount!: number | null;

  @ApiProperty({ enum: Object.values(EJournalEntryStatus) })
  status!: EJournalEntryStatus;
}
