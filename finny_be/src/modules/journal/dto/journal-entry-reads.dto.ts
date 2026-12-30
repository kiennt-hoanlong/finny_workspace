import {
  EBooksVersion,
  EJournalEntryCopyKind,
  EJournalEntryKind,
  EMisaEntryLabel,
  EMisaEntryState,
  GENERAL_JOURNAL_SEARCH_MAX_LENGTH,
  IBookRateQuery,
  IGeneralJournalQuery,
  IJournalEntryListQuery,
  IPartnerTermsInput,
  IPostingSuggestionQuery,
  OFF_BOOK_ENTRY_STATUSES,
  ON_BOOK_ENTRY_STATUSES,
  PARTNER_TERMS_MAX,
  POSTING_SUGGESTION_TEXT_MAX_LENGTH,
  TOffBookEntryStatus,
  TOnBookEntryStatus,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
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
  MaxLength,
  Min,
} from 'class-validator';
import { parseBooleanFlag, trimText } from '../../../common/dto/transforms';
import { DAY_PATTERN, DayField } from './journal-entry-input.dto';

/** The years a fiscal year of the books can be: a typo in the URL is refused, not searched. */
const FISCAL_YEAR_MIN = 2000;
const FISCAL_YEAR_MAX = 2999;

export const OptionalDayField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ type: String, format: 'date', description }),
    IsOptional(),
    Matches(DAY_PATTERN),
    IsISO8601({ strict: true }),
  );

export const OptionalIdField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ type: String, format: 'uuid', description }),
    IsOptional(),
    IsUUID(),
  );

/** The box "Version" of the books and of their figures. */
export const BooksVersionField = (): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({
      enum: Object.values(EBooksVersion),
      description: 'Left out: the original books',
    }),
    IsOptional(),
    IsIn(Object.values(EBooksVersion)),
  );

/** `true` and `false` in the query string; the frontend leaves out a mark that is off. */
export const OptionalFlagField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ type: Boolean, description }),
    IsOptional(),
    Transform(parseBooleanFlag),
    IsBoolean(),
  );

const SearchField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ maxLength: GENERAL_JOURNAL_SEARCH_MAX_LENGTH, description }),
    IsOptional(),
    Transform(trimText),
    IsString(),
    MaxLength(GENERAL_JOURNAL_SEARCH_MAX_LENGTH),
  );

/** The lists of the books take a page, never a size: 50 rows (catalogue section 0). */
class BookPageQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;
}

/** Route 1.5. */
export class JournalEntryCopyQueryDto {
  @ApiProperty({ enum: Object.values(EJournalEntryCopyKind) })
  @IsIn(Object.values(EJournalEntryCopyKind))
  copyKind!: EJournalEntryCopyKind;
}

/** Route 1.7: at least one of the three, checked by the service. */
export class PostingSuggestionQueryDto implements IPostingSuggestionQuery {
  @ApiPropertyOptional({ maxLength: POSTING_SUGGESTION_TEXT_MAX_LENGTH })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(POSTING_SUGGESTION_TEXT_MAX_LENGTH)
  description?: string;

  @OptionalIdField('A partner the entry names')
  partnerId?: string;

  @OptionalIdField('An expense item the entry names')
  expenseItemId?: string;
}

/** Route 1.8. */
export class BookRateQueryDto implements IBookRateQuery {
  @ApiProperty({ type: String, format: 'uuid' })
  @IsUUID()
  fundSourceId!: string;

  @DayField('The posting date of the entry being written')
  postingDate!: string;

  @OptionalIdField('The posted entry being amended: its own lines do not count')
  excludeEntryId?: string;
}

/** The days of credit of the partners of a form. */
export class PartnerTermsInputDto implements IPartnerTermsInput {
  @ApiProperty({ type: String, format: 'uuid', isArray: true, maxItems: PARTNER_TERMS_MAX })
  @IsArray()
  @ArrayMaxSize(PARTNER_TERMS_MAX)
  @IsUUID('all', { each: true })
  partnerIds!: string[];
}

/** Route 4.1. Every filter applies together; the order is fixed (QT-38). */
export class GeneralJournalQueryDto extends BookPageQueryDto implements IGeneralJournalQuery {
  @OptionalIdField('One period. Without it and without a range: the period today falls in')
  periodId?: string;

  @OptionalDayField('The first day of a range, with `to`, instead of a period')
  from?: string;

  @OptionalDayField('The last day of a range, with `from`')
  to?: string;

  @SearchField('Part of the entry number, the document number or the description of an entry')
  q?: string;

  @ApiPropertyOptional({ enum: ON_BOOK_ENTRY_STATUSES })
  @IsOptional()
  @IsIn(ON_BOOK_ENTRY_STATUSES)
  status?: TOnBookEntryStatus;

  @ApiPropertyOptional({ enum: Object.values(EJournalEntryKind) })
  @IsOptional()
  @IsIn(Object.values(EJournalEntryKind))
  kind?: EJournalEntryKind;

  @OptionalIdField('A voucher type of FIN-02')
  documentTypeId?: string;

  @OptionalIdField('The lines of this account and of those below it')
  accountId?: string;

  @OptionalIdField('The lines that name this partner, or one merged into it (QT-37)')
  partnerId?: string;

  @OptionalIdField('The lines that name this employee; payroll lines hidden from the caller stay')
  employeeId?: string;

  @OptionalIdField('The entries this user made')
  createdById?: string;

  @OptionalFlagField('Only the lines of entries marked "Thiếu tệp" (QT-11 e)')
  missingAttachment?: boolean;

  @OptionalFlagField('Only the lines of entries marked "Cần xuất lại" (FIN-02 QT-89 m)')
  needsMisaReexport?: boolean;

  @BooksVersionField()
  version?: EBooksVersion;

  @ApiPropertyOptional({
    enum: Object.values(EMisaEntryState),
    description: 'Only with version=MISA (UC 4.18)',
  })
  @IsOptional()
  @IsIn(Object.values(EMisaEntryState))
  misaState?: EMisaEntryState;

  @ApiPropertyOptional({
    enum: Object.values(EMisaEntryLabel),
    description: 'Only with version=MISA (UC 4.18)',
  })
  @IsOptional()
  @IsIn(Object.values(EMisaEntryLabel))
  misaLabel?: EMisaEntryLabel;
}

/** Route 4.2. */
export class JournalEntryListQueryDto extends BookPageQueryDto implements IJournalEntryListQuery {
  @ApiPropertyOptional({
    enum: OFF_BOOK_ENTRY_STATUSES,
    description: 'Left out: drafts and cancelled entries',
  })
  @IsOptional()
  @IsIn(OFF_BOOK_ENTRY_STATUSES)
  status?: TOffBookEntryStatus;

  @ApiPropertyOptional({ example: 2027 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(FISCAL_YEAR_MIN)
  @Max(FISCAL_YEAR_MAX)
  fiscalYear?: number;

  @OptionalIdField('One accounting period of the posting date (FIN-02 UC 4.4 3b)')
  periodId?: string;

  @SearchField('Part of the entry number, the document number or the description of an entry')
  q?: string;
}
