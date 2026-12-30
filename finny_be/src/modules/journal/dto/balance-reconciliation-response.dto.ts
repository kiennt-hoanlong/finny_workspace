import {
  EDiscrepancyField,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  EEntrySide,
  ELedgerCheckType,
  ELedgerIntegrityRunKind,
  ELedgerPartyKind,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  IBalanceDiscrepancy,
  IBalanceDiscrepancyPage,
  IClosingRunRef,
  IDiscrepancyAttachment,
  IDiscrepancyDifferences,
  IDiscrepancySubject,
  ILedgerIncident,
  ILedgerIntegrity,
  ILedgerParty,
  IOpenDiscrepancyGroup,
  IReconciliationRun,
  IReconciliationRunDetail,
  IReconciliationRunRef,
  IResolvedDiscrepancies,
  ISidedAmount,
  TDiscrepancyPeriod,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import { PaginationMetaDto } from '../../../common/swagger/pagination-meta.dto';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';

/** The DTOs below only document routes 7.1 to 7.6 for Swagger. */

export class ReconciliationRunRefDto implements IReconciliationRunRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: Object.values(EReconciliationRunKind) })
  kind!: EReconciliationRunKind;

  @ApiProperty({ format: 'date-time' })
  startedAt!: string;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  triggeredBy!: UserRefResponseDto | null;
}

export class ClosingRunRefDto extends ReconciliationRunRefDto implements IClosingRunRef {
  @ApiProperty({ type: String, nullable: true, description: 'The cause, of a recalculation' })
  note!: string | null;
}

export class ReconciliationRunResponseDto
  extends ReconciliationRunRefDto
  implements IReconciliationRun
{
  @ApiProperty({ enum: Object.values(EReconciliationRunStatus) })
  status!: EReconciliationRunStatus;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  finishedAt!: string | null;

  @ApiProperty({ type: Number, nullable: true, description: '`null` until the run is done' })
  discrepancyCount!: number | null;

  @ApiProperty()
  openDiscrepancyCount!: number;

  @ApiProperty({ type: String, nullable: true, description: 'Of a recalculation' })
  note!: string | null;
}

export class DiscrepancyPeriodDto implements TDiscrepancyPeriod {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date', example: '2027-01-01' })
  startDate!: string;

  @ApiProperty({ format: 'date', example: '2027-01-31' })
  endDate!: string;
}

export class SidedAmountDto implements ISidedAmount {
  @ApiProperty({ enum: Object.values(EEntrySide) })
  side!: EEntrySide;

  @ApiProperty({ description: 'In dong, never negative' })
  amount!: number;
}

export class DiscrepancyPartyDto extends CodedRefResponseDto implements ILedgerParty {
  @ApiProperty({ enum: Object.values(ELedgerPartyKind) })
  kind!: ELedgerPartyKind;
}

export class DiscrepancyAttachmentDto implements IDiscrepancyAttachment {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  byteSize!: number;
}

export class DiscrepancyDifferencesDto implements IDiscrepancyDifferences {
  @ApiProperty()
  debit!: number;

  @ApiProperty()
  credit!: number;

  @ApiProperty({ description: 'On the side of the stored figure' })
  closing!: number;
}

export class DiscrepancySubjectDto implements IDiscrepancySubject {
  @ApiProperty({ type: DiscrepancyPeriodDto })
  period!: DiscrepancyPeriodDto;

  @ApiProperty({ type: CodedRefResponseDto })
  account!: CodedRefResponseDto;

  @ApiProperty({ type: DiscrepancyPartyDto, nullable: true })
  party!: DiscrepancyPartyDto | null;

  @ApiProperty()
  payrollMasked!: boolean;

  @ApiProperty({ enum: Object.values(EDiscrepancyField), isArray: true })
  mismatchedFields!: EDiscrepancyField[];

  @ApiProperty()
  storedDebit!: number;

  @ApiProperty()
  recomputedDebit!: number;

  @ApiProperty()
  storedCredit!: number;

  @ApiProperty()
  recomputedCredit!: number;

  @ApiProperty({ type: SidedAmountDto })
  storedClosing!: SidedAmountDto;

  @ApiProperty({ type: SidedAmountDto })
  recomputedClosing!: SidedAmountDto;

  @ApiProperty({
    type: DiscrepancyDifferencesDto,
    description: 'Signed: recomputed minus stored, for each pair',
  })
  differences!: DiscrepancyDifferencesDto;

  @ApiProperty({ description: 'Of the closing balance when it differs, else of the first pair' })
  difference!: number;

  @ApiProperty({ type: [DiscrepancyAttachmentDto] })
  attachments!: DiscrepancyAttachmentDto[];
}

export class BalanceDiscrepancyDto extends DiscrepancySubjectDto implements IBalanceDiscrepancy {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: Object.values(EDiscrepancyStatus) })
  status!: EDiscrepancyStatus;

  @ApiProperty({ enum: Object.values(EDiscrepancyResolution), nullable: true })
  resolution!: EDiscrepancyResolution | null;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  resolvedBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  resolvedAt!: string | null;

  @ApiProperty({ type: ClosingRunRefDto, nullable: true })
  closedByRun!: ClosingRunRefDto | null;
}

export class BalanceDiscrepancyPageDto implements IBalanceDiscrepancyPage {
  @ApiProperty({ type: [BalanceDiscrepancyDto] })
  items!: BalanceDiscrepancyDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}

export class ReconciliationRunDetailResponseDto
  extends ReconciliationRunResponseDto
  implements IReconciliationRunDetail
{
  @ApiProperty()
  closedDiscrepancyCount!: number;

  @ApiProperty({ type: [DiscrepancyPeriodDto] })
  openPeriods!: DiscrepancyPeriodDto[];

  @ApiProperty({ type: BalanceDiscrepancyPageDto })
  discrepancies!: BalanceDiscrepancyPageDto;
}

export class OpenDiscrepancyGroupResponseDto
  extends DiscrepancySubjectDto
  implements IOpenDiscrepancyGroup
{
  @ApiProperty({ format: 'uuid', description: 'The newest line: what `resolve` takes' })
  discrepancyId!: string;

  @ApiProperty({ type: ReconciliationRunRefDto })
  firstRun!: ReconciliationRunRefDto;

  @ApiProperty({ type: ReconciliationRunRefDto })
  lastRun!: ReconciliationRunRefDto;
}

export class ResolvedDiscrepanciesResponseDto implements IResolvedDiscrepancies {
  @ApiProperty()
  closedCount!: number;
}

export class LedgerIntegrityLastRunDto {
  @ApiProperty({ enum: Object.values(ELedgerIntegrityRunKind) })
  kind!: ELedgerIntegrityRunKind;

  @ApiProperty({ format: 'date-time' })
  finishedAt!: string;
}

export class LedgerIncidentDto implements ILedgerIncident {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: Object.values(ELedgerCheckType) })
  checkType!: ELedgerCheckType;

  @ApiProperty({ type: DiscrepancyPeriodDto })
  period!: DiscrepancyPeriodDto;

  @ApiProperty({ format: 'date-time' })
  openedAt!: string;
}

export class LedgerIntegrityResponseDto implements ILedgerIntegrity {
  @ApiProperty({ type: LedgerIntegrityLastRunDto, nullable: true })
  lastRun!: LedgerIntegrityLastRunDto | null;

  @ApiProperty({ type: [LedgerIncidentDto] })
  openIncidents!: LedgerIncidentDto[];
}
