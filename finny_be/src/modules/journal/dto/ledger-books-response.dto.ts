import {
  EEntrySide,
  ELedgerPartyKind,
  IAccountLedger,
  IBalanceRowFigures,
  ILedgerAccount,
  ILedgerLine,
  ILedgerLineEntry,
  ILedgerLineForeign,
  ILedgerLinePartner,
  ILedgerParty,
  ILedgerRange,
  IPartyBalanceRow,
  IPartyBalances,
  ISidedAmount,
  ITrialBalance,
  ITrialBalanceRow,
  TForeignBalanceFigures,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import { DayRangeResponseDto } from './journal-entry-reads-response.dto';
import { MisaEntryStandingResponseDto } from './misa-version-response.dto';

export class SidedAmountResponseDto implements ISidedAmount {
  @ApiProperty({ enum: Object.values(EEntrySide), description: 'At 0 it says nothing' })
  side!: EEntrySide;

  @ApiProperty({ minimum: 0, description: 'In dong' })
  amount!: number;
}

export class LedgerRangeResponseDto extends DayRangeResponseDto implements ILedgerRange {
  @ApiProperty()
  startsPeriod!: boolean;

  @ApiProperty()
  endsPeriod!: boolean;

  @ApiProperty({ description: 'No period comes before: the opening balance is 0' })
  isFirstPeriod!: boolean;

  @ApiProperty({
    type: DayRangeResponseDto,
    nullable: true,
    description: 'The days whose closing balance is the opening balance of these',
  })
  previousRange!: DayRangeResponseDto | null;
}

export class LedgerAccountResponseDto extends CodedRefResponseDto implements ILedgerAccount {
  @ApiProperty({ description: 'The balances by party answer for it' })
  tracksParty!: boolean;

  @ApiProperty({ description: 'Its lines carry an amount in a foreign currency' })
  tracksForeignCurrency!: boolean;
}

export class LedgerPartyResponseDto extends CodedRefResponseDto implements ILedgerParty {
  @ApiProperty({ enum: Object.values(ELedgerPartyKind) })
  kind!: ELedgerPartyKind;
}

export class LedgerLineEntryResponseDto implements ILedgerLineEntry {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'BT-2027-00001' })
  entryNumber!: string;

  @ApiProperty({ type: String, nullable: true, example: 'PKT-2027-00001' })
  documentNumber!: string | null;
}

export class LedgerLinePartnerResponseDto
  extends CodedRefResponseDto
  implements ILedgerLinePartner
{
  @ApiProperty({ description: 'The code when the line was posted' })
  postedCode!: string;
}

export class LedgerLineForeignResponseDto implements ILedgerLineForeign {
  @ApiProperty({ example: 'USD' })
  currencyCode!: string;

  @ApiProperty({ example: '2000.00' })
  amount!: string;

  @ApiProperty({
    type: String,
    example: '25400.000000',
    nullable: true,
    description: 'The dong over the amount; null at an amount of 0',
  })
  exchangeRate!: string | null;
}

export class LedgerLineResponseDto implements ILedgerLine {
  @ApiProperty({ description: 'Of the journal line; a key of its own when payrollMasked' })
  id!: string;

  @ApiProperty({ type: LedgerLineEntryResponseDto })
  entry!: LedgerLineEntryResponseDto;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty({ type: String, nullable: true, description: '`null` when payrollMasked' })
  description!: string | null;

  @ApiProperty({ example: '6427, 133' })
  contraAccountText!: string;

  @ApiProperty({ minimum: 0 })
  debit!: number;

  @ApiProperty({ minimum: 0 })
  credit!: number;

  @ApiProperty({ type: SidedAmountResponseDto, nullable: true })
  balance!: SidedAmountResponseDto | null;

  @ApiProperty({ type: LedgerLinePartnerResponseDto, nullable: true })
  partner!: LedgerLinePartnerResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  employee!: CodedRefResponseDto | null;

  @ApiProperty({ type: LedgerLineForeignResponseDto, nullable: true })
  foreign!: LedgerLineForeignResponseDto | null;

  @ApiProperty({ description: 'The pay lines of an entry, added up for who may not see pay' })
  payrollMasked!: boolean;

  @ApiProperty({
    type: MisaEntryStandingResponseDto,
    nullable: true,
    description: '`null` unless the query asks for the MISA version',
  })
  misa!: MisaEntryStandingResponseDto | null;
}

/** 5.1. */
export class AccountLedgerResponseDto implements IAccountLedger {
  @ApiProperty({ type: LedgerAccountResponseDto })
  account!: LedgerAccountResponseDto;

  @ApiProperty({ type: LedgerPartyResponseDto, nullable: true })
  party!: LedgerPartyResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  fundSource!: CodedRefResponseDto | null;

  @ApiProperty({ type: LedgerRangeResponseDto })
  range!: LedgerRangeResponseDto;

  @ApiProperty({
    type: SidedAmountResponseDto,
    nullable: true,
    description: '`null` under a filter by department, project or expense item',
  })
  openingBalance!: SidedAmountResponseDto | null;

  @ApiProperty({ type: [LedgerLineResponseDto] })
  lines!: LedgerLineResponseDto[];

  @ApiProperty({ description: 'Before `q`' })
  lineCount!: number;

  @ApiProperty({ description: 'Of every line, whatever `q` hides' })
  totalDebit!: number;

  @ApiProperty({ description: 'Of every line, whatever `q` hides' })
  totalCredit!: number;

  @ApiProperty({ type: SidedAmountResponseDto, nullable: true })
  closingBalance!: SidedAmountResponseDto | null;

  @ApiProperty({ description: 'The person asked for does not narrow the pay hidden in it' })
  includesHiddenPay!: boolean;
}

export class ForeignBalanceFiguresResponseDto implements TForeignBalanceFigures {
  @ApiProperty({ example: '2000.00' })
  openingDebit!: string;

  @ApiProperty({ example: '0.00' })
  openingCredit!: string;

  @ApiProperty({ example: '0.00' })
  periodDebit!: string;

  @ApiProperty({ example: '0.00' })
  periodCredit!: string;

  @ApiProperty({ example: '2000.00' })
  closingDebit!: string;

  @ApiProperty({ example: '0.00' })
  closingCredit!: string;
}

export class BalanceRowFiguresResponseDto implements IBalanceRowFigures {
  @ApiProperty({ minimum: 0 })
  openingDebit!: number;

  @ApiProperty({ minimum: 0 })
  openingCredit!: number;

  @ApiProperty({ minimum: 0 })
  periodDebit!: number;

  @ApiProperty({ minimum: 0 })
  periodCredit!: number;

  @ApiProperty({ minimum: 0 })
  closingDebit!: number;

  @ApiProperty({ minimum: 0 })
  closingCredit!: number;

  @ApiProperty({
    type: ForeignBalanceFiguresResponseDto,
    nullable: true,
    description: '`null` unless the query names a foreign currency',
  })
  foreign!: ForeignBalanceFiguresResponseDto | null;
}

export class TrialBalanceRowResponseDto
  extends BalanceRowFiguresResponseDto
  implements ITrialBalanceRow
{
  @ApiProperty({ type: CodedRefResponseDto })
  account!: CodedRefResponseDto;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  parentId!: string | null;

  @ApiProperty({ minimum: 1, description: '1 at the top of the tree' })
  level!: number;

  @ApiProperty({ description: 'The balances by party answer for the account' })
  tracksParty!: boolean;
}

/** 5.2. */
export class TrialBalanceResponseDto implements ITrialBalance {
  @ApiProperty({ type: LedgerRangeResponseDto })
  range!: LedgerRangeResponseDto;

  @ApiProperty({
    type: [TrialBalanceRowResponseDto],
    description: 'By code, each parent right before its children',
  })
  rows!: TrialBalanceRowResponseDto[];

  @ApiProperty({ type: BalanceRowFiguresResponseDto })
  total!: BalanceRowFiguresResponseDto;
}

export class PartyBalanceRowResponseDto
  extends BalanceRowFiguresResponseDto
  implements IPartyBalanceRow
{
  @ApiProperty({
    type: LedgerPartyResponseDto,
    nullable: true,
    description: '`null`: posted without a party, or every employee when payrollMasked',
  })
  party!: LedgerPartyResponseDto | null;

  @ApiProperty({ description: 'The one row of every employee, for who may not see pay' })
  payrollMasked!: boolean;
}

/** 5.3. */
export class PartyBalancesResponseDto implements IPartyBalances {
  @ApiProperty({ type: LedgerAccountResponseDto })
  account!: LedgerAccountResponseDto;

  @ApiProperty({ type: LedgerRangeResponseDto })
  range!: LedgerRangeResponseDto;

  @ApiProperty({ type: [PartyBalanceRowResponseDto] })
  rows!: PartyBalanceRowResponseDto[];

  @ApiProperty({ type: BalanceRowFiguresResponseDto })
  total!: BalanceRowFiguresResponseDto;
}
