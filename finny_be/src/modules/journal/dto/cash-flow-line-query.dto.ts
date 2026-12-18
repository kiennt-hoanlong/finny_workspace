import {
  CASH_FLOW_INDICATOR_FILTERS,
  ECashFlowIndicatorSource,
  ICashFlowLineListQuery,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsUUID, Min, ValidateIf } from 'class-validator';
import { parseBooleanFlag } from '../../../common/dto/transforms';

const isIndicatorFilter = (value: unknown): boolean =>
  CASH_FLOW_INDICATOR_FILTERS.some((filter) => filter === value);

/** Route 6.1. */
export class CashFlowLineListQueryDto implements ICashFlowLineListQuery {
  @ApiProperty({ format: 'uuid', description: 'The period (chốt 6b D6)' })
  @IsUUID()
  periodId!: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: `The id of an indicator, or ${CASH_FLOW_INDICATOR_FILTERS.join(', ')} (chốt 6b A7)`,
  })
  @IsOptional()
  @ValidateIf((query: CashFlowLineListQueryDto) => !isIndicatorFilter(query.indicator))
  @IsUUID()
  indicator?: string;

  @ApiPropertyOptional({ enum: Object.values(ECashFlowIndicatorSource) })
  @IsOptional()
  @IsIn(Object.values(ECashFlowIndicatorSource))
  source?: ECashFlowIndicatorSource;

  @ApiPropertyOptional({ format: 'uuid', description: '"Nguồn tiền": the fund source' })
  @IsOptional()
  @IsUUID()
  cashSourceId?: string;

  @ApiPropertyOptional({ type: Boolean, description: '"Chỉ dòng tiền nội bộ"' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  internal?: boolean;
}
