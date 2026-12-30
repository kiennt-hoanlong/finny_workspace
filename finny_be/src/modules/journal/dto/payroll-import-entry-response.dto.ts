import {
  EJournalEntryStatus,
  IPayrollImportEntry,
  IPayrollImportEntryAmounts,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

class PayrollImportEntryAmountsDto implements IPayrollImportEntryAmounts {
  @ApiProperty({ type: Number, nullable: true, example: 20_000_000 })
  salary!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 2_000_000 })
  allowance!: number | null;

  @ApiProperty({ example: 2_100_000 })
  employeeInsurance!: number;

  @ApiProperty({ example: 120_000 })
  personalIncomeTax!: number;

  @ApiProperty({ example: 19_780_000 })
  netPay!: number;
}

/** Documents route 8.9 for Swagger. */
export class PayrollImportEntryResponseDto implements IPayrollImportEntry {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: Number, nullable: true, example: 2, description: 'The row of the file' })
  lineNo!: number | null;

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

  @ApiProperty({ type: String, nullable: true, example: 'Lương tháng 07/2025' })
  description!: string | null;

  @ApiProperty({
    type: PayrollImportEntryAmountsDto,
    nullable: true,
    description: 'As the file says; `null` when the pay is masked',
  })
  amounts!: PayrollImportEntryAmountsDto | null;

  @ApiProperty({ type: Number, nullable: true })
  totalAmount!: number | null;

  @ApiProperty()
  payrollMasked!: boolean;
}
