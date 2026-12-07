import { IPaginationMeta } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

export class PaginationMetaDto implements IPaginationMeta {
  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  totalPages!: number;
}
