import {
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  EJournalHistoryAction,
  EPostingSuggestionKind,
  IBookRate,
  IClearedJournalField,
  IGeneralJournalLine,
  IGeneralJournalMeta,
  IHistoryPostingSuggestion,
  IJournalEntryCopy,
  IJournalEntryListItem,
  IJournalHistoryEntry,
  IPartnerTerms,
  IPostingSuggestions,
  ITemplatePostingSuggestion,
  IUploadedJournalFile,
  OFF_BOOK_ENTRY_STATUSES,
  TJournalEntryCopyLine,
  TOffBookEntryStatus,
  TPostingSuggestion,
} from '@finny/shared';
import { ApiExtraModels, ApiProperty, getSchemaPath, OmitType } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import { PaginationMetaDto } from '../../../common/swagger/pagination-meta.dto';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';
import { JournalEntryLineResponseDto } from './journal-entry-response.dto';
import { MisaEntryStandingResponseDto } from './misa-version-response.dto';

export class JournalEntryCopyLineResponseDto
  extends OmitType(JournalEntryLineResponseDto, [
    'id',
    'account',
    'suggestedBookRate',
    'isDeductible',
    'contraAccountText',
    'roundingAdjusted',
    'payrollMasked',
  ] as const)
  implements TJournalEntryCopyLine
{
  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: '`null` once no line may be written to it: named in `clearedFields`',
  })
  account!: CodedRefResponseDto | null;
}

export class ClearedJournalFieldResponseDto implements IClearedJournalField {
  @ApiProperty({ type: Number, nullable: true, description: '`null` for a field of the entry' })
  lineNo!: number | null;

  @ApiProperty({ example: 'expenseItemId' })
  field!: string;
}

export class JournalEntryCopyResponseDto implements IJournalEntryCopy {
  @ApiProperty({ format: 'uuid' })
  copiedFromEntryId!: string;

  @ApiProperty({ enum: Object.values(EJournalEntryCopyKind) })
  copyKind!: EJournalEntryCopyKind;

  @ApiProperty({ format: 'date', description: 'Today' })
  postingDate!: string;

  @ApiProperty({ type: String, format: 'date', nullable: true, description: 'Today' })
  documentDate!: string | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  documentType!: CodedRefResponseDto | null;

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

  @ApiProperty({ type: [JournalEntryCopyLineResponseDto] })
  lines!: JournalEntryCopyLineResponseDto[];

  @ApiProperty({ type: [ClearedJournalFieldResponseDto] })
  clearedFields!: ClearedJournalFieldResponseDto[];
}

export class HistoryPostingSuggestionResponseDto implements IHistoryPostingSuggestion {
  @ApiProperty({ enum: [EPostingSuggestionKind.History] })
  kind!: typeof EPostingSuggestionKind.History;

  @ApiProperty({ type: CodedRefResponseDto })
  debitAccount!: CodedRefResponseDto;

  @ApiProperty({ type: CodedRefResponseDto })
  creditAccount!: CodedRefResponseDto;

  @ApiProperty()
  useCount!: number;

  @ApiProperty({ format: 'date-time' })
  lastUsedAt!: string;
}

export class TemplatePostingSuggestionLineResponseDto {
  @ApiProperty({ type: CodedRefResponseDto })
  debitAccount!: CodedRefResponseDto;

  @ApiProperty({ type: CodedRefResponseDto })
  creditAccount!: CodedRefResponseDto;
}

export class TemplatePostingSuggestionResponseDto implements ITemplatePostingSuggestion {
  @ApiProperty({ enum: [EPostingSuggestionKind.Template] })
  kind!: typeof EPostingSuggestionKind.Template;

  @ApiProperty({ type: CodedRefResponseDto, description: 'A sample transaction of FIN-02' })
  template!: CodedRefResponseDto;

  @ApiProperty({ type: [TemplatePostingSuggestionLineResponseDto] })
  lines!: TemplatePostingSuggestionLineResponseDto[];
}

@ApiExtraModels(HistoryPostingSuggestionResponseDto, TemplatePostingSuggestionResponseDto)
export class PostingSuggestionsResponseDto implements IPostingSuggestions {
  @ApiProperty({
    type: 'array',
    maxItems: 5,
    items: {
      oneOf: [
        { $ref: getSchemaPath(HistoryPostingSuggestionResponseDto) },
        { $ref: getSchemaPath(TemplatePostingSuggestionResponseDto) },
      ],
    },
  })
  suggestions!: TPostingSuggestion[];

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  lastExpenseItem!: CodedRefResponseDto | null;
}

export class BookRateResponseDto implements IBookRate {
  @ApiProperty({ type: String, nullable: true, example: '25400.000000' })
  rate!: string | null;

  @ApiProperty({ example: '2000.00' })
  foreignBalance!: string;

  @ApiProperty({ example: 50_800_000, description: 'In dong' })
  balance!: number;
}

export class PartnerTermsResponseDto implements IPartnerTerms {
  @ApiProperty({ format: 'uuid' })
  partnerId!: string;

  @ApiProperty({ type: Number, nullable: true, example: 30 })
  receivableCreditDays!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 45 })
  payableCreditDays!: number | null;

  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  defaultAccountId!: string | null;
}

export class DuplicateJournalFileResponseDto {
  @ApiProperty({ format: 'uuid' })
  storedFileId!: string;

  @ApiProperty()
  fileName!: string;
}

export class UploadedJournalFileResponseDto implements IUploadedJournalFile {
  @ApiProperty({ format: 'uuid' })
  storedFileId!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  byteSize!: number;

  @ApiProperty({ type: DuplicateJournalFileResponseDto, nullable: true })
  duplicateOf!: DuplicateJournalFileResponseDto | null;
}

export class GeneralJournalLineResponseDto implements IGeneralJournalLine {
  @ApiProperty({ format: 'uuid' })
  entryId!: string;

  @ApiProperty({ example: 'BT-2027-00001' })
  entryNumber!: string;

  @ApiProperty()
  lineNo!: number;

  @ApiProperty({ format: 'uuid', description: 'Of the line; of the first when payrollMasked' })
  lineId!: string;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty()
  documentNumber!: string;

  @ApiProperty({ format: 'date' })
  documentDate!: string;

  @ApiProperty({ type: String, nullable: true, description: '`null` exactly when payrollMasked' })
  description!: string | null;

  @ApiProperty({ type: CodedRefResponseDto })
  account!: CodedRefResponseDto;

  @ApiProperty({ example: '6427, 133' })
  contraAccountText!: string;

  @ApiProperty()
  debit!: number;

  @ApiProperty()
  credit!: number;

  @ApiProperty({ format: 'date-time' })
  postedAt!: string;

  @ApiProperty()
  missingAttachment!: boolean;

  @ApiProperty()
  needsMisaReexport!: boolean;

  @ApiProperty()
  payrollMasked!: boolean;

  @ApiProperty({
    type: MisaEntryStandingResponseDto,
    nullable: true,
    description: '`null` in the original books',
  })
  misa!: MisaEntryStandingResponseDto | null;
}

export class DayRangeResponseDto {
  @ApiProperty({ format: 'date' })
  from!: string;

  @ApiProperty({ format: 'date' })
  to!: string;
}

export class GeneralJournalMetaDto extends PaginationMetaDto implements IGeneralJournalMeta {
  @ApiProperty({ type: DayRangeResponseDto })
  range!: DayRangeResponseDto;

  @ApiProperty({ description: 'Of every line the filters keep' })
  totalDebit!: number;

  @ApiProperty({ description: 'Of every line the filters keep' })
  totalCredit!: number;

  @ApiProperty({ description: 'The person asked for does not narrow the pay hidden in it' })
  includesHiddenPay!: boolean;

  @ApiProperty({ description: 'Of the whole company, cancelled entries included' })
  needsMisaReexportCount!: number;

  @ApiProperty({ description: 'The company has an entry in the books' })
  companyHasEntries!: boolean;

  @ApiProperty()
  canExportMisa!: boolean;
}

export class JournalEntryListItemResponseDto implements IJournalEntryListItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: OFF_BOOK_ENTRY_STATUSES })
  status!: TOffBookEntryStatus;

  @ApiProperty({ type: String, nullable: true })
  entryNumber!: string | null;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty({ type: String, nullable: true })
  documentNumber!: string | null;

  @ApiProperty({ type: String, nullable: true })
  expectedDocumentNumber!: string | null;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  totalAmount!: number;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  cancelledBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  cancelledAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  cancelReason!: string | null;

  @ApiProperty()
  needsMisaReexport!: boolean;

  @ApiProperty()
  payrollMasked!: boolean;
}

export class JournalHistoryEntryResponseDto implements IJournalHistoryEntry {
  @ApiProperty({ description: 'The line of the audit log' })
  id!: string;

  @ApiProperty({ enum: Object.values(EJournalHistoryAction) })
  action!: EJournalHistoryAction;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  actor!: UserRefResponseDto | null;

  @ApiProperty({ format: 'date-time' })
  at!: string;
}
