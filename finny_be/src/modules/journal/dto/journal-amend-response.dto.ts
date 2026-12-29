import {
  EJournalRevisionKind,
  EMissingAttachmentReason,
  IAmendCheckItem,
  IAmendedJournalEntry,
  IJournalAmendCheck,
  IJournalEntryAttachments,
  IJournalRevision,
  IJournalRevisionDetail,
  ILedgerDayRange,
  IReversedJournalEntry,
  TJournalRevisionSnapshot,
} from '@finny/shared';
import { ApiProperty, PickType } from '@nestjs/swagger';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';
import {
  JournalAttachmentResponseDto,
  JournalEntryDetailResponseDto,
  JournalEntryResponseDto,
  JournalIssueResponseDto,
  JournalNoticeResponseDto,
  JournalPostResultResponseDto,
} from './journal-entry-response.dto';

export class LedgerDayRangeResponseDto implements ILedgerDayRange {
  @ApiProperty({ format: 'date' })
  from!: string;

  @ApiProperty({ format: 'date' })
  to!: string;
}

export class AmendCheckItemResponseDto implements IAmendCheckItem {
  @ApiProperty()
  allowed!: boolean;

  @ApiProperty({ type: JournalIssueResponseDto, isArray: true, description: 'Empty when allowed' })
  blockers!: JournalIssueResponseDto[];
}

/** Route 3.1. */
export class JournalAmendCheckResponseDto implements IJournalAmendCheck {
  @ApiProperty({ type: AmendCheckItemResponseDto })
  amend!: AmendCheckItemResponseDto;

  @ApiProperty({ type: AmendCheckItemResponseDto })
  cancel!: AmendCheckItemResponseDto;

  @ApiProperty({ type: AmendCheckItemResponseDto })
  reverse!: AmendCheckItemResponseDto;

  @ApiProperty({ type: LedgerDayRangeResponseDto, nullable: true })
  amendPostingDateRange!: LedgerDayRangeResponseDto | null;

  @ApiProperty({ type: LedgerDayRangeResponseDto, nullable: true })
  reversalPostingDateRange!: LedgerDayRangeResponseDto | null;

  @ApiProperty()
  reversalDescription!: string;
}

/** Route 3.2. */
export class AmendedJournalEntryResponseDto implements IAmendedJournalEntry {
  @ApiProperty({ type: JournalEntryDetailResponseDto })
  entry!: JournalEntryDetailResponseDto;

  @ApiProperty()
  revisionNo!: number;

  @ApiProperty({ type: JournalNoticeResponseDto, isArray: true })
  notices!: JournalNoticeResponseDto[];
}

/** Route 3.4. */
export class ReversedJournalEntryResponseDto implements IReversedJournalEntry {
  @ApiProperty({ type: JournalEntryResponseDto })
  entry!: JournalEntryResponseDto;

  @ApiProperty({ type: JournalPostResultResponseDto })
  postResult!: JournalPostResultResponseDto;
}

/** Route 3.5, one line. */
export class JournalRevisionResponseDto implements IJournalRevision {
  @ApiProperty()
  revisionNo!: number;

  @ApiProperty({ enum: Object.values(EJournalRevisionKind) })
  kind!: EJournalRevisionKind;

  @ApiProperty({ type: UserRefResponseDto })
  actor!: UserRefResponseDto;

  @ApiProperty({ format: 'date-time' })
  at!: string;

  @ApiProperty()
  reason!: string;
}

export class JournalRevisionSnapshotResponseDto
  extends PickType(JournalEntryResponseDto, [
    'postingDate',
    'documentDate',
    'documentType',
    'documentNumber',
    'description',
    'currencyCode',
    'exchangeRate',
    'template',
    'totalAmount',
    'lines',
    'attachments',
    'cashFlowLines',
  ] as const)
  implements TJournalRevisionSnapshot {}

/** Route 3.6. */
export class JournalRevisionDetailResponseDto
  extends JournalRevisionResponseDto
  implements IJournalRevisionDetail
{
  @ApiProperty({ type: JournalRevisionSnapshotResponseDto })
  before!: JournalRevisionSnapshotResponseDto;

  @ApiProperty({ type: JournalRevisionSnapshotResponseDto, nullable: true })
  after!: JournalRevisionSnapshotResponseDto | null;
}

/** Routes 3.7 and 3.8. */
export class JournalEntryAttachmentsResponseDto implements IJournalEntryAttachments {
  @ApiProperty({ description: 'Of the entry' })
  version!: number;

  @ApiProperty({ type: JournalAttachmentResponseDto, isArray: true })
  attachments!: JournalAttachmentResponseDto[];

  @ApiProperty({ enum: Object.values(EMissingAttachmentReason), isArray: true })
  missingAttachmentReasons!: EMissingAttachmentReason[];
}
