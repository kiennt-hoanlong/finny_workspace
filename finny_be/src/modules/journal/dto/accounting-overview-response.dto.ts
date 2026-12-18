import {
  EReconciliationRunKind,
  IAccountingCatchUpRange,
  IAccountingOverview,
  IAccountingOverviewPeriod,
  IAccountingOverviewReconciliation,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

export class AccountingOverviewPeriodDto implements IAccountingOverviewPeriod {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 2027 })
  fiscalYear!: number;

  @ApiProperty({ format: 'date', example: '2027-01-01' })
  startDate!: string;

  @ApiProperty({ format: 'date', example: '2027-01-31' })
  endDate!: string;

  @ApiProperty()
  isLocked!: boolean;
}

export class ReconciliationLastRunDto {
  @ApiProperty({ enum: EReconciliationRunKind })
  kind!: EReconciliationRunKind;

  @ApiProperty({ format: 'date-time' })
  finishedAt!: string;
}

export class AccountingOverviewReconciliationDto implements IAccountingOverviewReconciliation {
  @ApiProperty({ type: ReconciliationLastRunDto, nullable: true })
  lastRun!: ReconciliationLastRunDto | null;

  @ApiProperty()
  openDiscrepancyCount!: number;
}

export class AccountingCatchUpRangeDto implements IAccountingCatchUpRange {
  @ApiProperty({ format: 'date', example: '2025-07-01' })
  from!: string;

  @ApiProperty({ format: 'date', example: '2026-12-31' })
  to!: string;
}

/** What the "Kế toán" page shows of the working company. */
export class AccountingOverviewResponseDto implements IAccountingOverview {
  @ApiProperty({ type: AccountingOverviewPeriodDto, isArray: true })
  periods!: AccountingOverviewPeriodDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  currentPeriodId!: string | null;

  @ApiProperty()
  draftCount!: number;

  @ApiProperty({ type: AccountingOverviewReconciliationDto })
  reconciliation!: AccountingOverviewReconciliationDto;

  @ApiProperty({ type: AccountingCatchUpRangeDto, nullable: true })
  catchUp!: AccountingCatchUpRangeDto | null;

  @ApiProperty()
  payrollImportCount!: number;

  @ApiProperty()
  entryImportCount!: number;
}
