import { PRODUCT_SEARCH_MAX_LENGTH } from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ProductQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    maxLength: PRODUCT_SEARCH_MAX_LENGTH,
    description: 'Case-insensitive search in the name',
  })
  @IsOptional()
  @IsString()
  @MaxLength(PRODUCT_SEARCH_MAX_LENGTH)
  q?: string;
}
