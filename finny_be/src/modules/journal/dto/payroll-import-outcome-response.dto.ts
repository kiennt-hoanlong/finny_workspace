import { ICancelledPayrollImport, IPayrollNumberRange, IPostedPayrollImport } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { JournalIssueResponseDto } from './journal-entry-response.dto';
import { PayrollImportResponseDto } from './payroll-import-response.dto';

/** The DTOs below only document routes 8.6 and 8.8 for Swagger. */

class PayrollNumberRangeDto implements IPayrollNumberRange {
  @ApiProperty({ example: 'BT-2025-00001' })
  first!: string;

  @ApiProperty({ example: 'BT-2025-00003' })
  last!: string;
}

export class PostedPayrollImportResponseDto implements IPostedPayrollImport {
  @ApiProperty({ type: PayrollImportResponseDto })
  payrollImport!: PayrollImportResponseDto;

  @ApiProperty({ example: 3 })
  postedCount!: number;

  @ApiProperty({ type: PayrollNumberRangeDto })
  entryNumbers!: PayrollNumberRangeDto;

  @ApiProperty({
    type: PayrollNumberRangeDto,
    nullable: true,
    description: 'Of the numbers Finny gave; `null` when every document had one typed on it',
  })
  documentNumbers!: PayrollNumberRangeDto | null;

  @ApiProperty({
    type: [JournalIssueResponseDto],
    description: 'What keeps the other entries drafts, each with its `entryId`',
  })
  issues!: JournalIssueResponseDto[];
}

export class CancelledPayrollImportResponseDto
  extends PayrollImportResponseDto
  implements ICancelledPayrollImport
{
  @ApiProperty({ description: 'Entries cancelled now' })
  cancelledCount!: number;
}
