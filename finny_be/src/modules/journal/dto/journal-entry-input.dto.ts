import {
  DOCUMENT_NUMBER_MAX_LENGTH,
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryCopyKind,
  EJournalEntryInputMode,
  FOREIGN_AMOUNT_PATTERN,
  ICashFlowOverrideInput,
  ICreateJournalEntryInput,
  IJournalAttachmentInput,
  IJournalEntryInput,
  IJournalEntryLineInput,
  IJournalEntryVersionInput,
  INextDocumentNumberQuery,
  IPreviewJournalEntryInput,
  IUpdateJournalEntryInput,
  JOURNAL_AMOUNT_MAX,
  JOURNAL_ATTACHMENT_NOTE_MAX_LENGTH,
  JOURNAL_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINE_DESCRIPTION_MAX_LENGTH,
  JOURNAL_LINES_MAX,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  Allow,
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  NullableIdField,
  NullableTextField,
  ServiceCheckedNullableTextField,
} from '../../../common/dto/form-fields';
import { trimText } from '../../../common/dto/transforms';

/** `journal_entry_attachments.fileCategory` is a varchar(40). */
const FILE_CATEGORY_MAX_LENGTH = 40;
/** What reads as an amount in a foreign currency, past the limit of its box or not. */
const FOREIGN_AMOUNT_SHAPE = /^\d{1,30}(\.\d{1,2})?$/;
/** As many digits in dong. Without an end two amounts could add up to Infinity, which is no answer. */
const AMOUNT_SHAPE_MAX = 1e30;
export const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;
export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const DayField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: String, format: 'date', description }),
    Matches(DAY_PATTERN),
    IsISO8601({ strict: true }),
  );

const NullableDayField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: String, format: 'date', nullable: true, description }),
    ValidateIf((_object: object, value: unknown) => value !== null),
    Matches(DAY_PATTERN),
    IsISO8601({ strict: true }),
  );

/** Too many digits pass here: the service answers them with the issues of the line. */
const ForeignAmountField = (): PropertyDecorator =>
  applyDecorators(
    ApiProperty({
      type: String,
      nullable: true,
      pattern: FOREIGN_AMOUNT_PATTERN.source,
      description: 'The amount in the currency of the entry',
    }),
    ValidateIf((_object: object, value: unknown) => value !== null),
    IsString(),
    Matches(FOREIGN_AMOUNT_SHAPE),
  );

/**
 * A rate the form used to send. A tab opened before the rates were worked out of the amounts still
 * does: it is let through, or its work could not be saved, and read by nobody.
 */
const IgnoredField = (): PropertyDecorator => applyDecorators(ApiHideProperty(), Allow());

/**
 * An amount in dong: a whole number, one of the two sides 0. Which side, and how many digits it
 * has, is checked with the issues.
 */
const AmountField = (): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: Number, minimum: 0, maximum: JOURNAL_AMOUNT_MAX }),
    IsInt(),
    Min(0),
    Max(AMOUNT_SHAPE_MAX),
  );

/** Bảng 4.2b: one line. What breaks a business rule is answered as an issue, all at once. */
export class JournalEntryLineDto implements IJournalEntryLineInput {
  @ApiProperty({ type: String, format: 'uuid', required: false, description: 'A saved line' })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiProperty({ type: Number, nullable: true, minimum: 1 })
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsInt()
  @Min(1)
  pairNo!: number | null;

  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  accountId!: string;

  @AmountField()
  debit!: number;

  @AmountField()
  credit!: number;

  @NullableIdField('A partner of the group')
  partnerId!: string | null;

  @NullableIdField('An employee of the working company')
  employeeId!: string | null;

  @NullableIdField('A department of the working company')
  departmentId!: string | null;

  @NullableIdField('An expense item')
  expenseItemId!: string | null;

  @NullableIdField('A project')
  projectId!: string | null;

  @NullableIdField('A sub-item of the project')
  projectItemId!: string | null;

  @NullableIdField('A fund source of the working company')
  fundSourceId!: string | null;

  @NullableDayField('The due date')
  dueDate!: string | null;

  @ForeignAmountField()
  foreignAmount!: string | null;

  @ApiProperty({ enum: Object.values(EExchangeRateType), nullable: true })
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsIn(Object.values(EExchangeRateType))
  rateType!: EExchangeRateType | null;

  @ServiceCheckedNullableTextField(JOURNAL_LINE_DESCRIPTION_MAX_LENGTH)
  description!: string | null;

  @IgnoredField()
  lineExchangeRate?: unknown;

  @IgnoredField()
  rateOverrideReason?: unknown;
}

export class JournalAttachmentInputDto implements IJournalAttachmentInput {
  @ApiProperty({ type: String, format: 'uuid', description: 'A voucher file the caller uploaded' })
  @IsUUID()
  storedFileId!: string;

  @ApiProperty({ enum: Object.values(EJournalAttachmentPurpose) })
  @IsIn(Object.values(EJournalAttachmentPurpose))
  purpose!: EJournalAttachmentPurpose;

  @NullableTextField(FILE_CATEGORY_MAX_LENGTH)
  fileCategory!: string | null;

  @NullableTextField(JOURNAL_ATTACHMENT_NOTE_MAX_LENGTH)
  note!: string | null;
}

export class CashFlowOverrideInputDto implements ICashFlowOverrideInput {
  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  lineNo!: number;

  @ApiProperty({ type: Number, minimum: 1 })
  @IsInt()
  @Min(1)
  groupNo!: number;

  @ApiProperty({
    type: String,
    description:
      'As the preview gave it with the number: a cash line against other accounts by now does not take the indicator',
  })
  @IsString()
  contraAccountText!: string;

  @ApiProperty({ type: String, format: 'uuid', description: 'A line of B03' })
  @IsUUID()
  indicatorId!: string;
}

/** Bảng 4.2a and 4.2b. */
export class JournalEntryInputDto implements IJournalEntryInput {
  @DayField('The posting date')
  postingDate!: string;

  @NullableDayField('The document date')
  documentDate!: string | null;

  @NullableIdField('A voucher type of the catalogue')
  documentTypeId!: string | null;

  @ApiProperty({ enum: Object.values(EDocumentNumberSource) })
  @IsIn(Object.values(EDocumentNumberSource))
  documentNumberSource!: EDocumentNumberSource;

  @NullableTextField(DOCUMENT_NUMBER_MAX_LENGTH)
  documentNumber!: string | null;

  @NullableTextField(DOCUMENT_NUMBER_MAX_LENGTH)
  expectedDocumentNumber!: string | null;

  /** Too long, it passes here: the service answers it with the issues of the entry. */
  @ApiProperty({ type: String, maxLength: JOURNAL_DESCRIPTION_MAX_LENGTH })
  @Transform(trimText)
  @IsString()
  description!: string;

  @ApiProperty({ type: String, pattern: CURRENCY_CODE_PATTERN.source })
  @IsString()
  @Matches(CURRENCY_CODE_PATTERN)
  currencyCode!: string;

  @IgnoredField()
  exchangeRate?: unknown;

  @NullableIdField('The sample entry the form was filled from')
  templateId!: string | null;

  @ApiProperty({ enum: Object.values(EJournalEntryInputMode) })
  @IsIn(Object.values(EJournalEntryInputMode))
  inputMode!: EJournalEntryInputMode;

  @ApiProperty({ type: JournalEntryLineDto, isArray: true, maxItems: JOURNAL_LINES_MAX })
  @IsArray()
  @ArrayMaxSize(JOURNAL_LINES_MAX)
  @ValidateNested({ each: true })
  @Type(() => JournalEntryLineDto)
  lines!: JournalEntryLineDto[];

  @ApiProperty({ type: JournalAttachmentInputDto, isArray: true })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => JournalAttachmentInputDto)
  attachments!: JournalAttachmentInputDto[];

  @ApiProperty({ type: CashFlowOverrideInputDto, isArray: true })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CashFlowOverrideInputDto)
  cashFlowOverrides!: CashFlowOverrideInputDto[];
}

/** Route 1.4. */
export class PreviewJournalEntryDto
  extends JournalEntryInputDto
  implements IPreviewJournalEntryInput
{
  @ApiProperty({
    type: String,
    format: 'uuid',
    required: false,
    description: 'The draft the form edits; left out for a new entry',
  })
  @IsOptional()
  @IsUUID()
  entryId?: string;
}

/** Route 1.1, with an `Idempotency-Key` header. */
export class CreateJournalEntryDto
  extends JournalEntryInputDto
  implements ICreateJournalEntryInput
{
  @ApiProperty({ type: String, format: 'uuid', required: false })
  @IsOptional()
  @IsUUID()
  copiedFromEntryId?: string;

  @ApiProperty({ enum: Object.values(EJournalEntryCopyKind), required: false })
  @IsOptional()
  @IsIn(Object.values(EJournalEntryCopyKind))
  copyKind?: EJournalEntryCopyKind;

  @ApiProperty({ type: Boolean, required: false, description: '"Lưu và ghi sổ"' })
  @IsOptional()
  @IsBoolean()
  post?: boolean;

  @ApiProperty({
    type: Number,
    minimum: 0,
    required: false,
    description: 'Of the draft of another content the key has made: saves this one over it',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  replacesVersion?: number;
}

/** Route 1.2: the whole draft, at the version read. */
export class UpdateJournalEntryDto
  extends JournalEntryInputDto
  implements IUpdateJournalEntryInput
{
  @ApiProperty({ type: Number, minimum: 0 })
  @IsInt()
  @Min(0)
  version!: number;

  @ApiProperty({ type: Boolean, required: false, description: '"Lưu và ghi sổ"' })
  @IsOptional()
  @IsBoolean()
  post?: boolean;
}

/** Routes 1.3 and 2.1: the entry as it was read. */
export class JournalEntryVersionDto implements IJournalEntryVersionInput {
  @ApiProperty({ type: Number, minimum: 0 })
  @IsInt()
  @Min(0)
  version!: number;
}

/** Route 1.6. */
export class NextDocumentNumberQueryDto implements INextDocumentNumberQuery {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  documentTypeId!: string;

  @DayField('The document date')
  documentDate!: string;
}
