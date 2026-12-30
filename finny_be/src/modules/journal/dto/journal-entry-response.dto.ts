import {
  EApiErrorCode,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EDocumentNumberSource,
  EEntryImportMarkCode,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryAction,
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryRelation,
  EJournalEntryStatus,
  EJournalIssueSeverity,
  EJournalNoticeCode,
  EMissingAttachmentReason,
  ICashFlowLine,
  ICashFlowLinePreview,
  IJournalAttachment,
  IJournalEntry,
  IJournalEntryDetail,
  IJournalEntryImportLine,
  IJournalEntryImportIssue,
  IJournalEntryImportOrigin,
  IJournalEntryLine,
  IJournalEntryPayrollImport,
  IJournalEntryPreview,
  IJournalIssue,
  IJournalLinePreview,
  IJournalNotice,
  IJournalPostResult,
  INextDocumentNumber,
  IPostedJournalEntry,
  IRelatedJournalEntry,
  ISavedJournalEntry,
  TEntryImportParams,
  TJournalEntryImportMark,
  TJournalIssueParam,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';
import { AccountingOverviewPeriodDto } from './accounting-overview-response.dto';

export class JournalEntryLineResponseDto implements IJournalEntryLine {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  lineNo!: number;

  @ApiProperty({ type: Number, nullable: true })
  pairNo!: number | null;

  @ApiProperty({ type: CodedRefResponseDto })
  account!: CodedRefResponseDto;

  @ApiProperty()
  debit!: number;

  @ApiProperty()
  credit!: number;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  partner!: CodedRefResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  employee!: CodedRefResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  department!: CodedRefResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  expenseItem!: CodedRefResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  project!: CodedRefResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  projectItem!: CodedRefResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  fundSource!: CodedRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  dueDate!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '1500.00' })
  foreignAmount!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '25400.000000' })
  lineExchangeRate!: string | null;

  @ApiProperty({ enum: Object.values(EExchangeRateType), nullable: true })
  rateType!: EExchangeRateType | null;

  @ApiProperty({ type: String, nullable: true })
  suggestedBookRate!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rateOverrideReason!: string | null;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description: 'Whether its cost is deductible: as it was posted; as its item says on a draft',
  })
  isDeductible!: boolean | null;

  @ApiProperty({ example: '331' })
  contraAccountText!: string;

  @ApiProperty()
  roundingAdjusted!: boolean;

  @ApiProperty({ description: 'Pay lines added up for a reader who may not see pay (QT-59 d)' })
  payrollMasked!: boolean;
}

export class JournalAttachmentResponseDto implements IJournalAttachment {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  storedFileId!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  byteSize!: number;

  @ApiProperty({ enum: Object.values(EJournalAttachmentPurpose) })
  purpose!: EJournalAttachmentPurpose;

  @ApiProperty({ type: String, nullable: true })
  fileCategory!: string | null;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty({ type: UserRefResponseDto })
  attachedBy!: UserRefResponseDto;

  @ApiProperty({ format: 'date-time' })
  attachedAt!: string;

  @ApiProperty()
  version!: number;
}

export class CashFlowLinePreviewResponseDto implements ICashFlowLinePreview {
  @ApiProperty({ description: 'The line of 111, 112 or 113' })
  lineNo!: number;

  @ApiProperty()
  groupNo!: number;

  @ApiProperty()
  partNo!: number;

  @ApiProperty({ enum: Object.values(ECashFlowDirection) })
  direction!: ECashFlowDirection;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  contraAccountText!: string;

  @ApiProperty({ enum: Object.values(ECashFlowClassification) })
  classification!: ECashFlowClassification;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  indicator!: CodedRefResponseDto | null;

  @ApiProperty({ enum: Object.values(ECashFlowIndicatorSource) })
  source!: ECashFlowIndicatorSource;
}

export class CashFlowLineResponseDto
  extends CashFlowLinePreviewResponseDto
  implements ICashFlowLine
{
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  version!: number;
}

export class JournalEntryResponseDto implements IJournalEntry {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: Object.values(EJournalEntryStatus) })
  status!: EJournalEntryStatus;

  @ApiProperty({ enum: Object.values(EJournalEntryKind) })
  kind!: EJournalEntryKind;

  @ApiProperty({ enum: Object.values(EJournalEntryOrigin) })
  origin!: EJournalEntryOrigin;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  documentDate!: string | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  documentType!: CodedRefResponseDto | null;

  @ApiProperty({ type: String, nullable: true, example: 'PKT-2027-00001' })
  documentNumber!: string | null;

  @ApiProperty({ type: String, nullable: true })
  expectedDocumentNumber!: string | null;

  @ApiProperty({ enum: Object.values(EDocumentNumberSource) })
  documentNumberSource!: EDocumentNumberSource;

  @ApiProperty()
  description!: string;

  @ApiProperty({ example: 'VND' })
  currencyCode!: string;

  @ApiProperty({ example: '1.000000' })
  exchangeRate!: string;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  template!: CodedRefResponseDto | null;

  @ApiProperty({ enum: Object.values(EJournalEntryInputMode) })
  inputMode!: EJournalEntryInputMode;

  @ApiProperty({ type: String, nullable: true, example: 'BT-2027-00001' })
  entryNumber!: string | null;

  @ApiProperty()
  totalAmount!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  reversesEntryId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  reversalBasis!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  copiedFromEntryId!: string | null;

  @ApiProperty({ enum: Object.values(EJournalEntryCopyKind), nullable: true })
  copyKind!: EJournalEntryCopyKind | null;

  @ApiProperty()
  revisionCount!: number;

  @ApiProperty()
  version!: number;

  @ApiProperty({ type: UserRefResponseDto })
  createdBy!: UserRefResponseDto;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  updatedBy!: UserRefResponseDto | null;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  postedBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  postedAt!: string | null;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  cancelledBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  cancelledAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  cancelReason!: string | null;

  @ApiProperty({ type: JournalEntryLineResponseDto, isArray: true })
  lines!: JournalEntryLineResponseDto[];

  @ApiProperty({ type: JournalAttachmentResponseDto, isArray: true })
  attachments!: JournalAttachmentResponseDto[];

  @ApiProperty({ type: CashFlowLineResponseDto, isArray: true })
  cashFlowLines!: CashFlowLineResponseDto[];

  @ApiProperty({ enum: Object.values(EMissingAttachmentReason), isArray: true })
  missingAttachmentReasons!: EMissingAttachmentReason[];
}

export class JournalIssueResponseDto implements IJournalIssue {
  @ApiProperty({ description: 'An `EJournalIssueCode`' })
  code!: IJournalIssue['code'];

  @ApiProperty({ enum: Object.values(EJournalIssueSeverity) })
  severity!: EJournalIssueSeverity;

  @ApiProperty({ required: false })
  lineNo?: number;

  @ApiProperty({ required: false })
  pairNo?: number;

  @ApiProperty({ required: false, enum: ['DEBIT', 'CREDIT'] })
  side?: IJournalIssue['side'];

  @ApiProperty({ required: false })
  field?: string;

  @ApiProperty({ required: false, type: Object, additionalProperties: true })
  params?: Record<string, TJournalIssueParam>;
}

export class JournalNoticeResponseDto implements IJournalNotice {
  @ApiProperty({ enum: Object.values(EJournalNoticeCode) })
  code!: EJournalNoticeCode;

  @ApiProperty({ required: false })
  lineNo?: number;

  @ApiProperty({ required: false, type: Object, additionalProperties: true })
  params?: Record<string, TJournalIssueParam>;
}

export class JournalPostResultResponseDto implements IJournalPostResult {
  @ApiProperty()
  posted!: boolean;

  @ApiProperty({ enum: Object.values(EApiErrorCode), nullable: true })
  code!: EApiErrorCode | null;

  @ApiProperty({ type: JournalIssueResponseDto, isArray: true })
  issues!: JournalIssueResponseDto[];
}

/** Routes 1.1 and 1.2. */
export class SavedJournalEntryResponseDto implements ISavedJournalEntry {
  @ApiProperty({ type: JournalEntryResponseDto })
  entry!: JournalEntryResponseDto;

  @ApiProperty({ type: JournalIssueResponseDto, isArray: true, description: 'Warnings only' })
  issues!: JournalIssueResponseDto[];

  @ApiProperty({ type: JournalNoticeResponseDto, isArray: true })
  notices!: JournalNoticeResponseDto[];

  @ApiProperty({ type: JournalPostResultResponseDto, nullable: true })
  postResult!: JournalPostResultResponseDto | null;
}

/** Route 2.1. */
export class PostedJournalEntryResponseDto implements IPostedJournalEntry {
  @ApiProperty({ type: JournalEntryResponseDto })
  entry!: JournalEntryResponseDto;

  @ApiProperty({ type: JournalNoticeResponseDto, isArray: true })
  notices!: JournalNoticeResponseDto[];
}

export class JournalLinePreviewResponseDto implements IJournalLinePreview {
  @ApiProperty()
  lineNo!: number;

  @ApiProperty()
  debit!: number;

  @ApiProperty()
  credit!: number;

  @ApiProperty()
  contraAccountText!: string;

  @ApiProperty({ type: String, nullable: true })
  suggestedBookRate!: string | null;

  @ApiProperty()
  roundingAdjusted!: boolean;
}

/** Route 1.4. */
export class JournalEntryPreviewResponseDto implements IJournalEntryPreview {
  @ApiProperty({ type: JournalIssueResponseDto, isArray: true })
  issues!: JournalIssueResponseDto[];

  @ApiProperty({ type: JournalLinePreviewResponseDto, isArray: true })
  lines!: JournalLinePreviewResponseDto[];

  @ApiProperty({ type: CashFlowLinePreviewResponseDto, isArray: true })
  cashFlowLines!: CashFlowLinePreviewResponseDto[];

  @ApiProperty({ enum: Object.values(EMissingAttachmentReason), isArray: true })
  missingAttachmentReasons!: EMissingAttachmentReason[];
}

/** Route 1.6. */
export class NextDocumentNumberResponseDto implements INextDocumentNumber {
  @ApiProperty({ type: String, nullable: true, example: 'PKT-2027-00001' })
  number!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '2027' })
  cycleKey!: string | null;

  @ApiProperty()
  sequenceClosed!: boolean;

  @ApiProperty({ type: String, nullable: true })
  lastIssuedNumber!: string | null;
}

export class RelatedJournalEntryResponseDto implements IRelatedJournalEntry {
  @ApiProperty({ enum: Object.values(EJournalEntryRelation) })
  relation!: EJournalEntryRelation;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  entryNumber!: string | null;

  @ApiProperty({ enum: Object.values(EJournalEntryStatus) })
  status!: EJournalEntryStatus;

  @ApiProperty({ enum: Object.values(EJournalEntryKind) })
  kind!: EJournalEntryKind;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;
}

export class JournalEntryPayrollImportResponseDto implements IJournalEntryPayrollImport {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: '2027-01' })
  salaryMonth!: string;
}

class JournalEntryImportLineResponseDto implements IJournalEntryImportLine {
  @ApiProperty({ format: 'uuid' })
  lineId!: string;

  @ApiProperty({ example: 2, description: 'As Excel numbers the row' })
  rowNo!: number;

  @ApiProperty({ type: String, nullable: true, example: '333', description: 'Of the old books' })
  misaAccountCode!: string | null;
}

class JournalEntryImportMarkResponseDto implements TJournalEntryImportMark {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: '`null`: about the entry itself',
  })
  lineId!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The file of the row, unless it is the one the entry was made from',
  })
  fileName!: string | null;

  @ApiProperty({ example: 2 })
  rowNo!: number;

  @ApiProperty({ enum: Object.values(EEntryImportMarkCode) })
  code!: EEntryImportMarkCode;

  @ApiProperty({ type: Object, additionalProperties: true, description: 'What the text quotes' })
  params!: TEntryImportParams;

  @ApiProperty({ description: 'Whether "Đã kiểm, bỏ dấu" is offered' })
  canBeDismissed!: boolean;
}

class JournalEntryImportIssueResponseDto implements IJournalEntryImportIssue {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: '`null`: about the entry itself, or a line shown in a total',
  })
  lineId!: string | null;

  @ApiProperty({ example: 5, description: 'The row of the file at fault' })
  rowNo!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The file of the row, unless it is the one the entry was made from',
  })
  fileName!: string | null;

  @ApiProperty({ type: JournalIssueResponseDto })
  issue!: JournalIssueResponseDto;
}

class JournalEntryImportOriginResponseDto implements IJournalEntryImportOrigin {
  @ApiProperty({ type: [JournalEntryImportLineResponseDto] })
  lines!: JournalEntryImportLineResponseDto[];

  @ApiProperty({ type: [JournalEntryImportMarkResponseDto] })
  marks!: JournalEntryImportMarkResponseDto[];

  @ApiProperty({
    type: [JournalEntryImportIssueResponseDto],
    description: 'Of a draft: what its marks do not say',
  })
  issues!: JournalEntryImportIssueResponseDto[];

  @ApiProperty({ example: 2, description: 'Of a draft: the places to complete before posting' })
  openCount!: number;
}

/** Route 4.3. */
export class JournalEntryDetailResponseDto
  extends JournalEntryResponseDto
  implements IJournalEntryDetail
{
  @ApiProperty({ type: AccountingOverviewPeriodDto })
  period!: AccountingOverviewPeriodDto;

  @ApiProperty()
  needsMisaReexport!: boolean;

  @ApiProperty({ type: RelatedJournalEntryResponseDto, isArray: true })
  related!: RelatedJournalEntryResponseDto[];

  @ApiProperty({ type: JournalEntryPayrollImportResponseDto, nullable: true })
  payrollImport!: JournalEntryPayrollImportResponseDto | null;

  @ApiProperty({ type: JournalEntryImportOriginResponseDto, nullable: true })
  entryImport!: JournalEntryImportOriginResponseDto | null;

  @ApiProperty({ enum: Object.values(EJournalEntryAction), isArray: true })
  allowedActions!: EJournalEntryAction[];
}
