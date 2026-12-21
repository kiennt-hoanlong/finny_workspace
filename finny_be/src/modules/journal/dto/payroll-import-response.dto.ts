import {
  EJournalEntryStatus,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportSkippedEmployee,
  IPostedPayrollImport,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
  TPayrollColumnTotals,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';

/** The DTOs below only document routes 8.1 to 8.9 for Swagger. */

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

  @ApiProperty({ description: 'Rows of the file left out' })
  skippedCount!: number;

  @ApiProperty({ enum: Object.values(EPayrollImportStatus) })
  status!: EPayrollImportStatus;

  @ApiProperty({ type: Number, nullable: true, description: '`null` when the pay is masked' })
  totalAmount!: number | null;

  @ApiProperty({ description: 'The reader may not see one person’s pay (QT-59 d)' })
  payrollMasked!: boolean;

  @ApiProperty()
  version!: number;
}

export class PayrollImportSkippedEmployeeDto implements IPayrollImportSkippedEmployee {
  @ApiProperty({ example: 4, description: 'As Excel numbers the row' })
  lineNo!: number;

  @ApiProperty({ example: 'NV030' })
  employeeCode!: string;

  @ApiProperty({ type: String, nullable: true })
  jobTitle!: string | null;

  @ApiProperty({ enum: Object.values(EPayrollImportSkipReason) })
  reason!: EPayrollImportSkipReason;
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

  @ApiProperty({ type: [PayrollImportSkippedEmployeeDto] })
  skipped!: PayrollImportSkippedEmployeeDto[];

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

export class PayrollImportEntryResponseDto implements IPayrollImportEntry {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true, example: 'BT-2025-00001' })
  entryNumber!: string | null;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty({ enum: Object.values(EJournalEntryStatus) })
  status!: EJournalEntryStatus;

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: '`null` when the pay is masked',
  })
  employee!: CodedRefResponseDto | null;

  @ApiProperty({ type: String, nullable: true, example: 'Lương tháng 07/2025 NV012' })
  description!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  totalAmount!: number | null;

  @ApiProperty()
  payrollMasked!: boolean;
}

class EntryNumberRangeDto {
  @ApiProperty({ example: 'BT-2025-00001' })
  first!: string;

  @ApiProperty({ example: 'BT-2025-00003' })
  last!: string;
}

export class PostedPayrollImportResponseDto implements IPostedPayrollImport {
  @ApiProperty({ type: PayrollImportResponseDto })
  payrollImport!: PayrollImportResponseDto;

  @ApiProperty({ type: EntryNumberRangeDto })
  entryNumbers!: EntryNumberRangeDto;
}
