import {
  EBooksVersion,
  ELedgerPartnerCode,
  ELedgerPartnerScope,
  ELedgerPartyKind,
  IAccountLedgerFilter,
  ILedgerDayRange,
  ILedgerPeriodRange,
  ILedgerVersionAsk,
  IPartyBalanceQuery,
  ITrialBalanceQuery,
  LEDGER_QUERY_MAX_LENGTH,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';
import { CURRENCY_CODE_PATTERN } from './journal-entry-input.dto';
import {
  BooksVersionField,
  OptionalDayField,
  OptionalFlagField,
  OptionalIdField,
} from './journal-entry-reads.dto';

const IdField = (description: string): PropertyDecorator =>
  applyDecorators(ApiProperty({ type: String, format: 'uuid', description }), IsUUID());

const PartnerScopeField = (): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({
      enum: Object.values(ELedgerPartnerScope),
      default: ELedgerPartnerScope.MergedIntoKept,
      description: 'What counts for a partner others were merged into (QT-37)',
    }),
    IsOptional(),
    IsIn(Object.values(ELedgerPartnerScope)),
  );

const CurrencyField = (): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ example: 'USD', description: 'Adds the figures in that currency' }),
    IsOptional(),
    Matches(CURRENCY_CODE_PATTERN),
  );

/** Route 5.1 and its export: two days or two periods, checked by the service, then the filters. */
export class AccountLedgerQueryDto
  implements IAccountLedgerFilter, ILedgerVersionAsk, Partial<ILedgerDayRange & ILedgerPeriodRange>
{
  @OptionalDayField('The first day, with `to`, instead of two periods')
  from?: string;

  @OptionalDayField('The last day, with `from`')
  to?: string;

  @OptionalIdField('The first period, with `toPeriodId`, instead of two days')
  fromPeriodId?: string;

  @OptionalIdField('The last period, with `fromPeriodId`')
  toPeriodId?: string;

  @BooksVersionField()
  version?: EBooksVersion;

  @ApiPropertyOptional({
    maxLength: LEDGER_QUERY_MAX_LENGTH,
    description: 'Part of an entry number, a document number or a description. Only hides lines',
  })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(LEDGER_QUERY_MAX_LENGTH)
  q?: string;

  @OptionalIdField('The lines that name this partner')
  partnerId?: string;

  @PartnerScopeField()
  partnerScope?: ELedgerPartnerScope;

  @OptionalIdField('The lines that name this employee; payroll lines hidden from the caller stay')
  employeeId?: string;

  @OptionalIdField('The lines of this department; payroll lines hidden from the caller stay')
  departmentId?: string;

  @OptionalIdField('The lines of this project; payroll lines hidden from the caller stay')
  projectId?: string;

  @OptionalIdField('The lines of this expense item')
  expenseItemId?: string;

  @OptionalIdField('The lines of this fund source')
  fundSourceId?: string;
}

/** Route 5.5 of a ledger: its filters, and the codes its screen names the partners by. */
export class AccountLedgerExportQueryDto extends AccountLedgerQueryDto {
  @ApiPropertyOptional({
    enum: Object.values(ELedgerPartnerCode),
    default: ELedgerPartnerCode.Current,
    description: 'The code a line names its partner by',
  })
  @IsOptional()
  @IsIn(Object.values(ELedgerPartnerCode))
  partnerCode?: ELedgerPartnerCode;
}

/** Route 5.2 and its export. */
export class TrialBalanceQueryDto implements ITrialBalanceQuery {
  @IdField('The first period')
  fromPeriodId!: string;

  @IdField('The last period')
  toPeriodId!: string;

  @BooksVersionField()
  version?: EBooksVersion;

  @CurrencyField()
  currencyCode?: string;

  @OptionalFlagField('Also the rows without a figure')
  includeZero?: boolean;
}

/** Route 5.3 and its export. */
export class PartyBalanceQueryDto extends TrialBalanceQueryDto implements IPartyBalanceQuery {
  @IdField('An account that keeps balances by partner or by employee')
  accountId!: string;

  @ApiPropertyOptional({ enum: Object.values(ELedgerPartyKind) })
  @IsOptional()
  @IsIn(Object.values(ELedgerPartyKind))
  partyKind?: ELedgerPartyKind;

  @PartnerScopeField()
  partnerScope?: ELedgerPartnerScope;
}
