import {
  EPayrollImportColumn,
  IPayrollImportErrorRow,
  IPayrollImportErrorRows,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { PayrollImportSkipReasonDto } from './payroll-import-response.dto';

class PayrollImportErrorRowDto implements IPayrollImportErrorRow {
  @ApiProperty({ example: 4, description: 'As Excel numbers the row' })
  lineNo!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: Object.fromEntries(
      Object.values(EPayrollImportColumn).map((column) => [column, null]),
    ),
    description: 'The 17 cells of the template, as the file has them',
  })
  cells!: IPayrollImportErrorRow['cells'];

  @ApiProperty({ type: [PayrollImportSkipReasonDto] })
  reasons!: PayrollImportSkipReasonDto[];
}

/** Documents route 8.10 for Swagger. */
export class PayrollImportErrorRowsResponseDto implements IPayrollImportErrorRows {
  @ApiProperty({ example: 'luong-07-2025.xlsx' })
  fileName!: string;

  @ApiProperty({ type: [PayrollImportErrorRowDto] })
  rows!: PayrollImportErrorRowDto[];
}
