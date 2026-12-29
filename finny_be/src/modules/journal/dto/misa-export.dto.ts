import { IMisaExportInput, IMisaExportListQuery } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsUUID, Min } from 'class-validator';
import { OptionalIdField } from './journal-entry-reads.dto';

/** What is asked about one period before it is closed or exported. */
export class MisaPeriodQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  periodId!: string;
}

/** Routes 4.9 and 4.10. */
export class MisaExportInputDto implements IMisaExportInput {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  periodId!: string;

  @ApiProperty({ description: '"Chỉ xuất bút toán chưa từng xuất sang MISA"' })
  @IsBoolean()
  onlyNew!: boolean;
}

/** Route 4.11. The lists take a page, never a size: 50 rows (catalogue section 0). */
export class MisaExportListQueryDto implements IMisaExportListQuery {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @OptionalIdField('The exports of this period only')
  periodId?: string;
}
