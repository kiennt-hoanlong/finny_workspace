import {
  EPartnerDuplicateSignal,
  EPartnerImportAccountFault,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPartnerStatus,
  IPartnerDuplicateCandidate,
  IPartnerDuplicateSuggestion,
  IPartnerImportAccountNote,
  IPartnerImportRow,
  IPartnerImportRowReasonDetail,
  IResolvedPartnerImportRow,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import {
  IPartnerImportPendingRowView,
  IPartnerImportRefView,
  IPartnerImportView,
} from '../partner-import.view';
import { PartnerImportCellsDto } from './create-partner-import.dto';
import { PartnerSaveMergeSuggestionResponseDto } from './partner-response.dto';
import { UserRefResponseDto } from './user-ref-response.dto';

/** The view types below as classes, so Swagger can describe them. */
export class PartnerImportRefResponseDto implements IPartnerImportRefView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EPartnerImportSource })
  source!: EPartnerImportSource;

  @ApiProperty({ type: String, nullable: true, description: '`null` for a sync run.' })
  fileName!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The outside system of a sync run; `null` for a file.',
  })
  externalSystem!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class PartnerImportResponseDto
  extends PartnerImportRefResponseDto
  implements IPartnerImportView
{
  @ApiProperty({
    type: UserRefResponseDto,
    nullable: true,
    description: '`null` when the system started it: a scheduled sync.',
  })
  createdBy!: UserRefResponseDto | null;

  @ApiProperty({
    enum: EPartnerImportStatus,
    description: 'Waiting and running imports are read again until they end.',
  })
  status!: EPartnerImportStatus;

  @ApiProperty({ description: 'The rows sent: empty rows are left out.' })
  totalRows!: number;

  @ApiProperty({ description: 'The number of the last row sent, at least `totalRows`.' })
  lastRowNumber!: number;

  @ApiProperty()
  importedCount!: number;

  @ApiProperty()
  errorCount!: number;

  @ApiProperty()
  skippedCount!: number;

  @ApiProperty()
  pendingCount!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'FAILED: the row it stopped at; the rows before it keep their results (3a).',
  })
  failedAtRowNumber!: number | null;

  @ApiProperty({ description: 'Always false: the file is read in the browser and not kept.' })
  hasSourceFile!: boolean;
}

export class PartnerImportRowReasonResponseDto implements IPartnerImportRowReasonDetail {
  @ApiProperty({ enum: EPartnerImportRowReason })
  code!: EPartnerImportRowReason;

  @ApiProperty({ enum: EPartnerImportColumn, nullable: true, description: 'The column at fault.' })
  column!: EPartnerImportColumn | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'GROUP_NOT_FOUND, GROUP_INACTIVE: the group code; USED_EXISTING: the code of the partner ' +
      'used; SKIPPED_BY_USER: the reason given.',
  })
  value!: string | null;
}

export class PartnerImportAccountNoteResponseDto implements IPartnerImportAccountNote {
  @ApiProperty({ enum: EPartnerImportAccountFault })
  fault!: EPartnerImportAccountFault;

  @ApiProperty({ enum: EPartnerImportColumn, description: 'The column at fault.' })
  column!: EPartnerImportColumn;
}

export class PartnerDuplicateCandidateResponseDto
  extends CodedRefResponseDto
  implements IPartnerDuplicateCandidate
{
  @ApiProperty({
    type: String,
    nullable: true,
    description: "An individual's tax code comes masked: its last four characters (QT-34 a).",
  })
  taxCode!: string | null;

  @ApiProperty({ type: String, nullable: true })
  address!: string | null;

  @ApiProperty({ enum: EPartnerStatus, description: 'Never MERGED.' })
  status!: EPartnerStatus;

  @ApiProperty({ description: 'One of our own companies ("Công ty trong nhóm").' })
  isInternal!: boolean;
}

export class PartnerDuplicateSuggestionResponseDto implements IPartnerDuplicateSuggestion {
  @ApiProperty({ type: PartnerDuplicateCandidateResponseDto })
  partner!: PartnerDuplicateCandidateResponseDto;

  @ApiProperty({ enum: EPartnerDuplicateSignal, isArray: true, description: 'Strongest first.' })
  signals!: EPartnerDuplicateSignal[];

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'The merged partner that matched, shown as the partner it was merged into.',
  })
  matchedMerged!: CodedRefResponseDto | null;
}

export class PartnerImportRowResponseDto implements IPartnerImportRow {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  importId!: string;

  @ApiProperty()
  rowNumber!: number;

  @ApiProperty({
    enum: EPartnerImportRowResult,
    nullable: true,
    description: '`null`: not checked yet, or a failed import stopped before the row.',
  })
  result!: EPartnerImportRowResult | null;

  @ApiProperty({
    type: PartnerImportRowReasonResponseDto,
    nullable: true,
    description: '`null` for a row imported, and a row not checked.',
  })
  reason!: PartnerImportRowReasonResponseDto | null;

  @ApiProperty({ type: PartnerImportCellsDto })
  cells!: PartnerImportCellsDto;

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'The partner the row created, or the one chosen for it.',
  })
  partner!: CodedRefResponseDto | null;

  @ApiProperty({ description: 'The row had no code and its partner was given one.' })
  isCodeAssigned!: boolean;

  @ApiProperty({
    type: PartnerImportAccountNoteResponseDto,
    nullable: true,
    description:
      'The partner was added without the bank account of the row, which is wrong. `null` for ' +
      'every other row.',
  })
  accountNote!: PartnerImportAccountNoteResponseDto | null;

  @ApiProperty({
    type: [PartnerDuplicateSuggestionResponseDto],
    description: 'A row waiting: the partners it may duplicate. Empty for the other rows.',
  })
  suggestions!: PartnerDuplicateSuggestionResponseDto[];
}

export class ResolvedPartnerImportRowResponseDto
  extends PartnerImportRowResponseDto
  implements IResolvedPartnerImportRow
{
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'USE_EXISTING: the name of the row, added as an alias of the partner. `null` when none was ' +
      'added, as when the partner carries that name already, and for the other choices.',
  })
  savedAlias!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'DT00131',
    description:
      'USE_EXISTING: the code of an Excel row, kept as an old code of the partner. `null` when ' +
      'none was kept, as when a partner has that code already, and for the other choices.',
  })
  savedOldCode!: string | null;

  @ApiProperty({
    type: [PartnerSaveMergeSuggestionResponseDto],
    description:
      'CREATE_NEW: the merge suggestions left for an accountant, one for each partner the row ' +
      'suggested (QT-22 f). Empty when an accountant chose, when the row ended in error, and for ' +
      'the other choices.',
  })
  createdMergeSuggestions!: PartnerSaveMergeSuggestionResponseDto[];
}

export class PartnerImportPendingRowResponseDto
  extends PartnerImportRowResponseDto
  implements IPartnerImportPendingRowView
{
  @ApiProperty({ type: PartnerImportRefResponseDto })
  import!: PartnerImportRefResponseDto;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'The code the row came with, once a partner has it (QT-01): CREATE_NEW then answers ' +
      '`PARTNER_CODE_TAKEN`. `null` while it is free, and for a row without a code.',
  })
  takenCode!: string | null;
}
