import { FISCAL_YEAR_MAX, FISCAL_YEAR_MIN, IUpdateFiscalYearInput } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsISO8601, Max, Min } from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { FiscalYearOptionalFieldsDto, IsCalendarDay } from './fiscal-year-fields';

/** "Sửa" (UC 4.3 luồng sửa). A field left out is left as it is. */
export class UpdateFiscalYearDto
  extends FiscalYearOptionalFieldsDto
  implements IUpdateFiscalYearInput
{
  @ApiProperty({
    format: 'date-time',
    description: '`updatedAt` of the year the form was opened with: a newer one is refused',
  })
  @IsISO8601({ strict: true })
  expectedUpdatedAt!: string;

  @ApiPropertyOptional({ minimum: FISCAL_YEAR_MIN, maximum: FISCAL_YEAR_MAX })
  @OptionalNotNull()
  @IsInt()
  @Min(FISCAL_YEAR_MIN)
  @Max(FISCAL_YEAR_MAX)
  year?: number;

  @ApiPropertyOptional({ format: 'date' })
  @OptionalNotNull()
  @IsCalendarDay()
  startDate?: string;

  @ApiPropertyOptional({ format: 'date' })
  @OptionalNotNull()
  @IsCalendarDay()
  endDate?: string;
}
