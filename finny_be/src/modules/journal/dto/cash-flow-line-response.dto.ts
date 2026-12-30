import {
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ECashFlowSkipReason,
  IBulkAssignCashFlowResult,
  ICashFlowAutoAssignment,
  ICashFlowGroup,
  ICashFlowLineDetail,
  ICashFlowLineRef,
  ICashFlowLineView,
  ICashFlowSkippedLine,
  ILedgerLineEntry,
  TCashFlowPart,
  TCashFlowPeriod,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';

/** The DTOs below only document routes 6.1 to 6.5 for Swagger. */

export class CashFlowLineEntryDto implements ILedgerLineEntry {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'BT-2027-00016' })
  entryNumber!: string;

  @ApiProperty({ type: String, nullable: true })
  documentNumber!: string | null;
}

export class CashFlowPeriodDto implements TCashFlowPeriod {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date', example: '2027-01-01' })
  startDate!: string;

  @ApiProperty({ format: 'date', example: '2027-01-31' })
  endDate!: string;

  @ApiProperty()
  isLocked!: boolean;
}

export class CashFlowLineViewResponseDto implements ICashFlowLineView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty({ type: CashFlowLineEntryDto })
  entry!: CashFlowLineEntryDto;

  @ApiProperty({ type: String, nullable: true, description: '`null` exactly when payrollMasked' })
  description!: string | null;

  @ApiProperty({ type: CodedRefResponseDto })
  cashAccount!: CodedRefResponseDto;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  cashSource!: CodedRefResponseDto | null;

  @ApiProperty({ example: '6427, 1331' })
  contraAccountText!: string;

  @ApiProperty({ enum: Object.values(ECashFlowDirection) })
  direction!: ECashFlowDirection;

  @ApiProperty({ description: 'In dong' })
  amount!: number;

  @ApiProperty({ enum: Object.values(ECashFlowClassification) })
  classification!: ECashFlowClassification;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  indicator!: CodedRefResponseDto | null;

  @ApiProperty({ enum: Object.values(ECashFlowIndicatorSource) })
  source!: ECashFlowIndicatorSource;

  @ApiProperty()
  isInternal!: boolean;

  @ApiProperty({ type: CashFlowPeriodDto })
  period!: CashFlowPeriodDto;

  @ApiProperty()
  canEdit!: boolean;

  @ApiProperty()
  payrollMasked!: boolean;
}

export class CashFlowAutoAssignmentDto implements ICashFlowAutoAssignment {
  @ApiProperty({ enum: Object.values(ECashFlowClassification) })
  classification!: ECashFlowClassification;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  indicator!: CodedRefResponseDto | null;

  @ApiProperty({ enum: Object.values(ECashFlowAssignmentBasis) })
  basis!: ECashFlowAssignmentBasis;

  @ApiProperty({ type: [String] })
  mappingLabels!: string[];
}

export class CashFlowPartDto implements TCashFlowPart {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  partNo!: number;

  @ApiProperty()
  amount!: number;

  @ApiProperty({ enum: Object.values(ECashFlowClassification) })
  classification!: ECashFlowClassification;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  indicator!: CodedRefResponseDto | null;
}

export class CashFlowGroupDto implements ICashFlowGroup {
  @ApiProperty()
  amount!: number;

  @ApiProperty({ type: [CashFlowPartDto] })
  parts!: CashFlowPartDto[];
}

export class CashFlowLineDetailResponseDto
  extends CashFlowLineViewResponseDto
  implements ICashFlowLineDetail
{
  @ApiProperty({ type: CashFlowAutoAssignmentDto })
  assignment!: CashFlowAutoAssignmentDto;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  editedBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  editedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  editReason!: string | null;

  @ApiProperty({ type: CashFlowGroupDto })
  group!: CashFlowGroupDto;
}

export class CashFlowLineRefResponseDto implements ICashFlowLineRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  version!: number;
}

export class CashFlowSkippedLineDto implements ICashFlowSkippedLine {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: Object.values(ECashFlowSkipReason) })
  reason!: ECashFlowSkipReason;

  @ApiProperty({ type: String, nullable: true })
  entryNumber!: string | null;

  @ApiProperty({ type: CashFlowPeriodDto, nullable: true })
  period!: CashFlowPeriodDto | null;

  @ApiProperty({ description: 'Of a stale line: the caller changed it, in another tab' })
  changedByYou!: boolean;
}

export class BulkAssignCashFlowResultResponseDto implements IBulkAssignCashFlowResult {
  @ApiProperty({ type: [CashFlowLineRefResponseDto] })
  updated!: CashFlowLineRefResponseDto[];

  @ApiProperty({ type: [CashFlowSkippedLineDto] })
  skipped!: CashFlowSkippedLineDto[];
}
