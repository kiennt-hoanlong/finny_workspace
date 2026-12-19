import { FISCAL_YEAR_MAX, FISCAL_YEAR_MIN, ICreateFiscalYearInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { FiscalYearOptionalFieldsDto, IsCalendarDay } from './fiscal-year-fields';

/**
 * "Mở năm tài chính" (UC 4.3, Bảng 4.3). The year belongs to the working company: the company is
 * never taken from the body.
 */
export class CreateFiscalYearDto
  extends FiscalYearOptionalFieldsDto
  implements ICreateFiscalYearInput
{
  @ApiProperty({ minimum: FISCAL_YEAR_MIN, maximum: FISCAL_YEAR_MAX, example: 2027 })
  @IsInt()
  @Min(FISCAL_YEAR_MIN)
  @Max(FISCAL_YEAR_MAX)
  year!: number;

  @ApiProperty({ format: 'date', example: '2027-01-01' })
  @IsCalendarDay()
  startDate!: string;

  @ApiProperty({ format: 'date', example: '2027-12-31' })
  @IsCalendarDay()
  endDate!: string;
}
