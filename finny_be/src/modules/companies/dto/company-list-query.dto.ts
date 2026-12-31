import {
  ADMIN_LIST_PAGE_SIZE,
  COMPANY_SEARCH_MAX_LENGTH,
  ECompanyStatus,
  ICompanyListQuery,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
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

  @ApiPropertyOptional({
    maxLength: COMPANY_SEARCH_MAX_LENGTH,
    description: 'Part of a code, a name or a tax code',
  })
  @IsOptional()
  @IsString()
  @MaxLength(COMPANY_SEARCH_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({ enum: ECompanyStatus, description: 'Left out: every status' })
  @IsOptional()
  @IsEnum(ECompanyStatus)
  status?: ECompanyStatus;

  @ApiPropertyOptional({ description: '`true`: only those marked without an evidence file' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' || value === 'false' ? value === 'true' : value,
  )
  @IsBoolean()
  evidenceMissing?: boolean;
}
