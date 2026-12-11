import { ADMIN_LIST_PAGE_SIZE, ECompanyStatus, ICompanyListQuery } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

/** `GET /companies` (FIN-01 Bảng 3.8): paged by 50, in the order of the codes. */
export class CompanyListQueryDto extends PaginationQueryDto implements ICompanyListQuery {
  @ApiPropertyOptional({ default: ADMIN_LIST_PAGE_SIZE, minimum: 1, maximum: ADMIN_LIST_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ADMIN_LIST_PAGE_SIZE)
  override limit: number = ADMIN_LIST_PAGE_SIZE;

  @ApiPropertyOptional({ enum: ECompanyStatus, description: 'Left out: every status' })
  @IsOptional()
  @IsEnum(ECompanyStatus)
  status?: ECompanyStatus;
}
