import {
  ELockStatus,
  IFiscalYearDetail,
  IPendingStatementsChange,
  IReplacedFiscalYearFile,
  IFiscalYearDefaults,
  IFiscalYearFile,
  IFiscalYearView,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FiscalYearFileResponseDto implements IFiscalYearFile {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  sizeBytes!: number;
}

/** A fiscal year of the working company. */
export class FiscalYearResponseDto implements IFiscalYearView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 2027 })
  year!: number;

  @ApiProperty({ format: 'date' })
  startDate!: string;

  @ApiProperty({ format: 'date' })
  endDate!: string;

  @ApiProperty({ enum: ELockStatus })
  status!: ELockStatus;

  @ApiProperty()
  periodCount!: number;

  @ApiProperty()
  lockedPeriodCount!: number;

  @ApiProperty({ type: String, nullable: true })
  taxNoticeNo!: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  taxNoticeDate!: string | null;

  @ApiProperty({ type: FiscalYearFileResponseDto, nullable: true })
  taxNoticeFile!: FiscalYearFileResponseDto | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  fsIssuedOn!: string | null;

  @ApiProperty({ type: FiscalYearFileResponseDto, nullable: true })
  fsFile!: FiscalYearFileResponseDto | null;

  @ApiProperty({ description: 'The only year that shows "Kỳ đầu tiên dùng Finny"' })
  isFirstYear!: boolean;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  firstPeriodStart!: string | null;

  @ApiProperty({ description: 'QT-15 c: the year and its dates no longer change' })
  areDatesLocked!: boolean;

  @ApiProperty({ description: 'QT-14.1 e' })
  isFirstPeriodLocked!: boolean;

  @ApiProperty({
    description: 'The books have an entry of the year, a draft or a cancelled one too',
  })
  hasEntries!: boolean;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

class PendingStatementsChangeResponseDto implements IPendingStatementsChange {
  @ApiProperty({ format: 'uuid' })
  requestId!: string;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  fsIssuedOn!: string | null;

  @ApiPropertyOptional({ type: FiscalYearFileResponseDto, nullable: true })
  fsFile!: FiscalYearFileResponseDto | null;

  @ApiProperty()
  requesterName!: string;

  @ApiProperty()
  canWithdraw!: boolean;
}

class ReplacedFiscalYearFileResponseDto
  extends FiscalYearFileResponseDto
  implements IReplacedFiscalYearFile
{
  @ApiProperty({ format: 'date-time' })
  replacedAt!: string;
}

/** A year with what waits for the CEO (3c) and its replaced statements files (QT-87 c). */
export class FiscalYearDetailResponseDto
  extends FiscalYearResponseDto
  implements IFiscalYearDetail
{
  @ApiPropertyOptional({ type: PendingStatementsChangeResponseDto, nullable: true })
  pendingStatementsChange!: PendingStatementsChangeResponseDto | null;

  @ApiProperty({ type: ReplacedFiscalYearFileResponseDto, isArray: true })
  replacedFsFiles!: ReplacedFiscalYearFileResponseDto[];
}

/** What the form "Mở năm tài chính" opens with. */
export class FiscalYearDefaultsResponseDto implements IFiscalYearDefaults {
  @ApiProperty()
  isFirstYear!: boolean;

  @ApiProperty()
  year!: number;

  @ApiProperty({ format: 'date' })
  startDate!: string;

  @ApiProperty({ format: 'date' })
  endDate!: string;

  @ApiProperty({ description: 'The caller holds the chief accountant role at the working company' })
  canChooseFirstPeriod!: boolean;
}
