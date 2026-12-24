import {
  ELedgerCheckType,
  ELockStatus,
  EPeriodLedgerCheckOutcome,
  ILedgerIncident,
  IPeriodReconciliationState,
  EPeriodLockAction,
  EPeriodLockConditionCode,
  EPeriodReopenOutcome,
  IAccountingPeriodListItem,
  IAccountingPeriodRights,
  IBlockingPeriod,
  IExpiringReopenRequest,
  IPendingPeriodReopen,
  IPeriodLedgerCheckResult,
  IPeriodLockCondition,
  IPeriodLockEventView,
  IPeriodLockPreview,
  IPeriodReopenResult,
  IUnclassifiedCash,
  IUnsettledAccount,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class PendingPeriodReopenResponseDto implements IPendingPeriodReopen {
  @ApiProperty({ format: 'uuid' })
  requestId!: string;

  @ApiProperty()
  requesterName!: string;

  @ApiProperty({ description: 'Only the requester sees "Rút đề nghị"' })
  canWithdraw!: boolean;
}

class AccountingPeriodRightsResponseDto implements IAccountingPeriodRights {
  @ApiProperty()
  canLock!: boolean;

  @ApiProperty()
  canReopen!: boolean;

  @ApiProperty({ description: '4a: reopening sends a request to the CEO instead' })
  reopenNeedsApproval!: boolean;

  @ApiProperty()
  canCheckLedger!: boolean;
}

/** A row of the period list (UC 4.4 bước 1). */
export class AccountingPeriodListItemResponseDto implements IAccountingPeriodListItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  number!: number;

  @ApiProperty({ format: 'date' })
  startDate!: string;

  @ApiProperty({ format: 'date' })
  endDate!: string;

  @ApiProperty({ enum: ELockStatus })
  status!: ELockStatus;

  @ApiProperty({ description: 'Locked from the start, by nobody (QT-14.1 c)' })
  isPreLocked!: boolean;

  @ApiProperty({ type: String, nullable: true })
  lockedByName!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lockedAt!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Mã kiểm tra sổ (QT-22 c)' })
  ledgerHash!: string | null;

  @ApiPropertyOptional({ type: PendingPeriodReopenResponseDto, nullable: true })
  pendingReopen!: PendingPeriodReopenResponseDto | null;

  @ApiProperty({ type: AccountingPeriodRightsResponseDto })
  rights!: AccountingPeriodRightsResponseDto;
}

class BlockingPeriodResponseDto implements IBlockingPeriod {
  @ApiProperty({ format: 'uuid' })
  periodId!: string;

  @ApiProperty({ format: 'uuid' })
  fiscalYearId!: string;

  @ApiProperty({ example: '2027-01' })
  period!: string;
}

class PeriodReconciliationStateResponseDto implements IPeriodReconciliationState {
  @ApiProperty({ format: 'uuid' })
  runId!: string;

  @ApiProperty()
  isFinished!: boolean;

  @ApiProperty()
  discrepancyCount!: number;
}

class LedgerIncidentPeriodResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date' })
  startDate!: string;

  @ApiProperty({ format: 'date' })
  endDate!: string;
}

class LedgerIncidentResponseDto implements ILedgerIncident {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ELedgerCheckType })
  checkType!: ELedgerCheckType;

  @ApiProperty({ type: LedgerIncidentPeriodResponseDto })
  period!: LedgerIncidentPeriodResponseDto;

  @ApiProperty({ format: 'date-time' })
  openedAt!: string;
}

class PeriodLockConditionResponseDto implements IPeriodLockCondition {
  @ApiProperty({ minimum: 1, maximum: 6 })
  number!: number;

  @ApiProperty({ enum: EPeriodLockConditionCode })
  code!: EPeriodLockConditionCode;

  @ApiProperty()
  isMet!: boolean;

  @ApiProperty({ type: String, isArray: true })
  mentions!: string[];

  @ApiProperty({ description: '(d), (g), (h): their source is not built yet, shown met' })
  isAwaitingSource!: boolean;

  @ApiPropertyOptional({
    type: BlockingPeriodResponseDto,
    description: '3i: an unmet (a) links to the earliest earlier period still open',
  })
  blockingPeriod?: BlockingPeriodResponseDto;

  @ApiPropertyOptional({
    type: PeriodReconciliationStateResponseDto,
    description: '(d): the reconciliation run as the lock was asked (3d)',
  })
  reconciliation?: PeriodReconciliationStateResponseDto;

  @ApiPropertyOptional({
    type: LedgerIncidentResponseDto,
    isArray: true,
    description: '(h) unmet: the open data incidents (3h)',
  })
  openIncidents?: LedgerIncidentResponseDto[];
}

class UnclassifiedCashResponseDto implements IUnclassifiedCash {
  @ApiProperty()
  count!: number;

  @ApiProperty()
  total!: number;
}

class ExpiringReopenResponseDto implements IExpiringReopenRequest {
  @ApiProperty({ format: 'uuid' })
  requestId!: string;

  @ApiProperty({ example: '2027-12' })
  period!: string;
}

class UnsettledAccountResponseDto implements IUnsettledAccount {
  @ApiProperty({ format: 'uuid' })
  accountId!: string;

  @ApiProperty({ example: '5111' })
  code!: string;

  @ApiProperty({ description: 'In dong, always positive' })
  balance!: number;
}

/** What the "Khóa kỳ" dialog opens with. */
export class PeriodLockPreviewResponseDto implements IPeriodLockPreview {
  @ApiProperty({ format: 'uuid' })
  periodId!: string;

  @ApiProperty({ example: '2027-12' })
  period!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ type: PeriodLockConditionResponseDto, isArray: true })
  conditions!: PeriodLockConditionResponseDto[];

  @ApiProperty()
  areConditionsMet!: boolean;

  @ApiPropertyOptional({ type: UnclassifiedCashResponseDto, nullable: true })
  unclassifiedCash!: UnclassifiedCashResponseDto | null;

  @ApiProperty()
  canOpenUnclassifiedCash!: boolean;

  @ApiPropertyOptional({ type: ExpiringReopenResponseDto, nullable: true })
  expiringReopen!: ExpiringReopenResponseDto | null;

  @ApiProperty({
    type: UnsettledAccountResponseDto,
    isArray: true,
    description: '4c: the accounts of income, costs and results left with a balance at year end',
  })
  unsettledAccounts!: UnsettledAccountResponseDto[];
}

export class PeriodReopenResultResponseDto implements IPeriodReopenResult {
  @ApiProperty({ enum: EPeriodReopenOutcome })
  outcome!: EPeriodReopenOutcome;

  @ApiProperty({ type: AccountingPeriodListItemResponseDto })
  period!: AccountingPeriodListItemResponseDto;
}

/** A line of "Lịch sử" (QT-21). */
export class PeriodLockEventResponseDto implements IPeriodLockEventView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EPeriodLockAction })
  action!: EPeriodLockAction;

  @ApiProperty()
  actorName!: string;

  @ApiProperty({ format: 'date-time' })
  occurredAt!: string;

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ type: String, nullable: true })
  ledgerHash!: string | null;

  @ApiProperty()
  unclassifiedCashCount!: number;

  @ApiProperty()
  unclassifiedCashTotal!: number;

  @ApiProperty({ description: 'A lock whose hash differs from the lock before it' })
  isLedgerChanged!: boolean;
}

export class PeriodLedgerCheckResponseDto implements IPeriodLedgerCheckResult {
  @ApiProperty({ format: 'uuid' })
  periodId!: string;

  @ApiProperty({ example: '2027-12' })
  period!: string;

  @ApiProperty()
  isMatched!: boolean;

  @ApiProperty({ enum: EPeriodLedgerCheckOutcome })
  outcome!: EPeriodLedgerCheckOutcome;

  @ApiProperty({ format: 'date-time' })
  checkedAt!: string;
}
