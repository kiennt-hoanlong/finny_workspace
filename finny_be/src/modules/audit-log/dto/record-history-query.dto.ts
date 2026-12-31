import { ADMIN_LIST_PAGE_SIZE, IRecordHistoryQuery } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsISO8601, IsOptional, Matches, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/**
 * The `id` of a milestone: the number of its line. A page open since before a milestone was a
 * line still sends the id of a row, the number of its line then its place in it.
 */
const ROW_ID = /^\d{1,9}(-\d{1,4})?$/;

/** Query of a "change history" (FIN-01 Bảng 3.8): read 20 milestones at a time by the screens (50 at most), filtered by a range of days. */
export class RecordHistoryQueryDto extends PaginationQueryDto implements IRecordHistoryQuery {
  @ApiPropertyOptional({ default: ADMIN_LIST_PAGE_SIZE, minimum: 1, maximum: ADMIN_LIST_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ADMIN_LIST_PAGE_SIZE)
  override limit: number = ADMIN_LIST_PAGE_SIZE;

  @ApiPropertyOptional({ format: 'date', description: 'First day included, in Vietnam time' })
  @IsOptional()
  @Matches(DAY)
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({ format: 'date', description: 'Last day included, in Vietnam time' })
  @IsOptional()
  @Matches(DAY)
  @IsISO8601({ strict: true })
  to?: string;

  @ApiPropertyOptional({
    description:
      'The `id` of the first milestone of the first page: those written since are left out',
  })
  @IsOptional()
  @Matches(ROW_ID)
  upTo?: string;
}
