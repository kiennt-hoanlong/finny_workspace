import {
  EBooksVersion,
  FISCAL_YEAR_MAX,
  FISCAL_YEAR_MIN,
  IAccountLedgerPrint,
  IAccountLedgerPrintFilters,
  IBookPrintHead,
  ICancelledEntriesPrint,
  ICancelledEntriesPrintInput,
  ICancelledEntryPrintRow,
  IGeneralJournalPrint,
  IGeneralJournalPrintFilters,
  IGeneralJournalPrintLine,
  IJournalEntryPrint,
  IJournalEntryPrintInput,
  IPartyBalancesPrint,
  ITrialBalancePrint,
  TGeneralJournalPrintInput,
} from '@finny/shared';
import { ApiProperty, OmitType, PickType } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';
import { AccountingCodedRefDto } from './accounting-lookups-response.dto';
import {
  DayRangeResponseDto,
  GeneralJournalLineResponseDto,
  JournalEntryListItemResponseDto,
} from './journal-entry-reads-response.dto';
import { BooksVersionField, GeneralJournalQueryDto } from './journal-entry-reads.dto';
import { JournalEntryDetailResponseDto } from './journal-entry-response.dto';
import {
  AccountLedgerResponseDto,
  PartyBalancesResponseDto,
  TrialBalanceResponseDto,
} from './ledger-books-response.dto';

/** The filters of route 4.1 without its page: a print holds every row. */
export class GeneralJournalPrintDto
  extends OmitType(GeneralJournalQueryDto, ['page'] as const)
  implements TGeneralJournalPrintInput {}

export class CancelledEntriesPrintDto implements ICancelledEntriesPrintInput {
  @ApiProperty({ minimum: FISCAL_YEAR_MIN, maximum: FISCAL_YEAR_MAX, example: 2027 })
  @IsInt()
  @Min(FISCAL_YEAR_MIN)
  @Max(FISCAL_YEAR_MAX)
  fiscalYear!: number;
}

export class JournalEntryPrintDto implements IJournalEntryPrintInput {
  @BooksVersionField()
  version?: EBooksVersion;
}

class BookPrintHeadResponseDto implements IBookPrintHead {
  @ApiProperty({ example: 'Mindra' })
  companyName!: string;

  @ApiProperty({ description: 'The name of whoever printed it' })
  printedBy!: string;

  @ApiProperty({ format: 'date-time' })
  printedAt!: string;
}

export class GeneralJournalPrintLineResponseDto
  extends PickType(GeneralJournalLineResponseDto, [
    'entryId',
    'entryNumber',
    'lineNo',
    'postingDate',
    'documentNumber',
    'description',
    'debit',
    'credit',
  ] as const)
  implements IGeneralJournalPrintLine
{
  @ApiProperty({ example: '6427' })
  accountCode!: string;
}

export class GeneralJournalPrintFiltersDto implements IGeneralJournalPrintFilters {
  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  account!: AccountingCodedRefDto | null;

  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  documentType!: AccountingCodedRefDto | null;

  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  partner!: AccountingCodedRefDto | null;

  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  employee!: AccountingCodedRefDto | null;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  createdBy!: UserRefResponseDto | null;
}

export class GeneralJournalPrintResponseDto
  extends BookPrintHeadResponseDto
  implements IGeneralJournalPrint
{
  @ApiProperty({ type: DayRangeResponseDto })
  range!: DayRangeResponseDto;

  @ApiProperty({ type: GeneralJournalPrintFiltersDto })
  filters!: GeneralJournalPrintFiltersDto;

  @ApiProperty({ description: 'A period of these days is not locked' })
  hasOpenPeriod!: boolean;

  @ApiProperty({ description: 'The person asked for does not narrow the pay hidden in it' })
  includesHiddenPay!: boolean;

  @ApiProperty({ type: [GeneralJournalPrintLineResponseDto] })
  lines!: GeneralJournalPrintLineResponseDto[];

  @ApiProperty()
  totalDebit!: number;

  @ApiProperty()
  totalCredit!: number;
}

export class AccountLedgerPrintFiltersDto implements IAccountLedgerPrintFilters {
  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  partner!: AccountingCodedRefDto | null;

  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  employee!: AccountingCodedRefDto | null;

  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  department!: AccountingCodedRefDto | null;

  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  project!: AccountingCodedRefDto | null;

  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  expenseItem!: AccountingCodedRefDto | null;

  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  fundSource!: AccountingCodedRefDto | null;
}

export class AccountLedgerPrintResponseDto
  extends BookPrintHeadResponseDto
  implements IAccountLedgerPrint
{
  @ApiProperty({ type: AccountLedgerResponseDto })
  ledger!: AccountLedgerResponseDto;

  @ApiProperty({ type: AccountLedgerPrintFiltersDto })
  filters!: AccountLedgerPrintFiltersDto;

  @ApiProperty({ description: 'A period of these days is not locked' })
  hasOpenPeriod!: boolean;
}

export class TrialBalancePrintResponseDto
  extends BookPrintHeadResponseDto
  implements ITrialBalancePrint
{
  @ApiProperty({ type: TrialBalanceResponseDto })
  balance!: TrialBalanceResponseDto;

  @ApiProperty({ description: 'A period of the table is not locked' })
  hasOpenPeriod!: boolean;
}

export class PartyBalancesPrintResponseDto
  extends BookPrintHeadResponseDto
  implements IPartyBalancesPrint
{
  @ApiProperty({ type: PartyBalancesResponseDto })
  balances!: PartyBalancesResponseDto;

  @ApiProperty({ description: 'A period of the table is not locked' })
  hasOpenPeriod!: boolean;
}

export class JournalEntryPrintResponseDto
  extends BookPrintHeadResponseDto
  implements IJournalEntryPrint
{
  @ApiProperty({ type: JournalEntryDetailResponseDto })
  entry!: JournalEntryDetailResponseDto;
}

export class CancelledEntryPrintRowResponseDto
  extends PickType(JournalEntryListItemResponseDto, [
    'id',
    'entryNumber',
    'postingDate',
    'documentNumber',
    'description',
    'totalAmount',
    'cancelledBy',
    'cancelledAt',
    'cancelReason',
  ] as const)
  implements ICancelledEntryPrintRow
{
  @ApiProperty({ type: String, nullable: true, example: 'Phiếu kế toán' })
  documentTypeName!: string | null;
}

export class CancelledEntriesPrintResponseDto
  extends BookPrintHeadResponseDto
  implements ICancelledEntriesPrint
{
  @ApiProperty({ example: 2027 })
  fiscalYear!: number;

  @ApiProperty({ type: [CancelledEntryPrintRowResponseDto] })
  entries!: CancelledEntryPrintRowResponseDto[];
}
