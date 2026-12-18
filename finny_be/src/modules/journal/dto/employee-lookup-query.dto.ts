import { EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH, IEmployeeLookupQuery } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength } from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

/** `GET /accounting/lookups/employees`. */
export class EmployeeLookupQueryDto implements IEmployeeLookupQuery {
  @ApiPropertyOptional({
    maxLength: EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH,
    description: 'Part of the code or the name, accents and case ignored.',
  })
  @Transform(trimText)
  @IsString()
  @MaxLength(EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH)
  q: string = '';
}
