import {
  EPayrollImportColumn,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntryAmounts,
  IPayrollImportMark,
  IPayrollImportSkippedEmployee,
  IPayrollImportSkipReason,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
  TPayrollColumnTotals,
  TPayrollImportParams,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';

/** The DTOs below only document routes 8.1 to 8.4 for Swagger. */

export class PayrollImportResponseDto implements IPayrollImport {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: '2025-07' })
  salaryMonth!: string;

  @ApiProperty({ example: 'luong-07-2025.xlsx' })
  fileName!: string;

  @ApiProperty({ type: UserRefResponseDto })
  createdBy!: UserRefResponseDto;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ description: 'Employees imported, one entry each' })
  employeeCount!: number;

  @ApiProperty({ description: 'Employees of the file left out' })
  skippedCount!: number;

  @ApiProperty({ description: 'Entries still in the import, whatever their status' })
  entryCount!: number;

  @ApiProperty({ description: 'How many of them are drafts' })
  draftCount!: number;

  @ApiProperty({ enum: Object.values(EPayrollImportStatus) })
  status!: EPayrollImportStatus;

  @ApiProperty({ type: Number, nullable: true, description: '`null` when the pay is masked' })
  totalAmount!: number | null;

  @ApiProperty({ description: 'The reader may not see one person’s pay (QT-59 d)' })
  payrollMasked!: boolean;

  @ApiProperty()
  version!: number;
}

export class PayrollImportSkipReasonDto implements IPayrollImportSkipReason {
  @ApiProperty({ enum: Object.values(EPayrollImportSkipReason) })
  code!: EPayrollImportSkipReason;

  @ApiPropertyOptional({
    enum: Object.values(EPayrollImportColumn),
    description: 'The column at fault',
  })
  field?: EPayrollImportColumn;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    example: { accountCode: '6429' },
    description: 'What the sentence quotes: each code names its own',
  })
  params?: TPayrollImportParams;
}

export class PayrollImportSkippedEmployeeDto implements IPayrollImportSkippedEmployee {
  @ApiProperty({ example: 4, description: 'As Excel numbers the row' })
  lineNo!: number;

  @ApiProperty({ example: 'NV030' })
  employeeCode!: string;

  @ApiProperty({ type: String, nullable: true })
  jobTitle!: string | null;

  @ApiProperty({ type: [PayrollImportSkipReasonDto] })
  reasons!: PayrollImportSkipReasonDto[];

  @ApiPropertyOptional({
    enum: Object.values(EPayrollImportSkipReason),
    deprecated: true,
    description: 'For tabs opened before v0.4.0: read `reasons`',
  })
  reason?: EPayrollImportSkipReason;
}

export class PayrollImportMarkDto implements IPayrollImportMark {
  @ApiProperty({ format: 'uuid' })
  entryId!: string;

  @ApiProperty({ example: 2, description: 'As Excel numbers the row' })
  lineNo!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'NV012',
    description: '`null` when the pay is masked',
  })
  employeeCode!: string | null;

  @ApiProperty({ enum: Object.values(EPayrollImportMarkCode) })
  code!: EPayrollImportMarkCode;

  @ApiProperty({ type: 'object', additionalProperties: true, example: { accountCode: '6421' } })
  params!: TPayrollImportParams;

  @ApiProperty({
    description: 'The entry may be posted without a department once this is dismissed',
  })
  canDismiss!: boolean;
}

export class PayrollImportDetailResponseDto
  extends PayrollImportResponseDto
  implements IPayrollImportDetail
{
  @ApiProperty({
    type: 'object',
    nullable: true,
    additionalProperties: { type: 'number' },
    example: Object.fromEntries(PAYROLL_IMPORT_AMOUNT_COLUMNS.map((column) => [column, 0])),
    description: 'By column of the file; `null` when the pay is masked',
  })
  columnTotals!: TPayrollColumnTotals | null;

  @ApiProperty({
    type: 'object',
    nullable: true,
    additionalProperties: { type: 'number' },
    example: { salary: 0, allowance: 0, employeeInsurance: 0, personalIncomeTax: 0, netPay: 0 },
    description: 'Over the entries still in the import; `null` when the pay is masked',
  })
  entryTotals!: IPayrollImportEntryAmounts | null;

  @ApiProperty({ type: [PayrollImportSkippedEmployeeDto] })
  skipped!: PayrollImportSkippedEmployeeDto[];

  @ApiProperty({ type: [PayrollImportMarkDto] })
  marks!: PayrollImportMarkDto[];

  @ApiProperty({ description: 'A file of catch-up entries owes pay for the month too' })
  hasEntryImport!: boolean;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  postedBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  postedAt!: string | null;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  cancelledBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  cancelledAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  cancelReason!: string | null;
}
