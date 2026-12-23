import {
  ECashFlowClassification,
  ECashFlowDirection,
  ICashFlowLookupQuery,
  ICashFlowMappingInput,
  ICashFlowMappingListQuery,
  IUpdateCashFlowMappingInput,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { IsInstant } from '../../../common/decorators/is-instant.decorator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';

const DIRECTIONS = Object.values(ECashFlowDirection);
/** The code of a line of B03, or "Không tính". */
const INDICATOR_PATTERN = new RegExp(`^(\\d{2}|${ECashFlowClassification.Excluded})$`);
const ACCOUNT_SEARCH_MAX_LENGTH = 20;

export class CashFlowMappingQueryDto implements ICashFlowMappingListQuery {
  @ApiPropertyOptional({ enum: DIRECTIONS })
  @IsOptional()
  @IsIn(DIRECTIONS)
  direction?: ECashFlowDirection;

  @ApiPropertyOptional({ example: '02', description: 'A line of B03, or EXCLUDED' })
  @IsOptional()
  @Matches(INDICATOR_PATTERN)
  indicator?: string;

  @ApiPropertyOptional({ maxLength: ACCOUNT_SEARCH_MAX_LENGTH, example: '642' })
  @IsOptional()
  @IsString()
  @MaxLength(ACCOUNT_SEARCH_MAX_LENGTH)
  search?: string;
}

/** "Thử tra" (4.19 bước 3); the screen says 3a, 3b before it asks. */
export class CashFlowLookupQueryDto implements ICashFlowLookupQuery {
  @ApiProperty({ enum: DIRECTIONS })
  @IsIn(DIRECTIONS)
  direction!: ECashFlowDirection;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  accountId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  sampleEntryId?: string;
}

/** "Thêm dòng" (Bảng 4.19a). A field left out or `null` is answered with 5e, in its turn. */
export class CashFlowMappingInputDto implements ICashFlowMappingInput {
  @ApiProperty({ enum: DIRECTIONS, nullable: true })
  @IsOptional()
  @IsIn(DIRECTIONS)
  direction: ECashFlowDirection | null = null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  contraAccountId: string | null = null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  sampleEntryId: string | null = null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  indicatorId: string | null = null;

  @ApiProperty({ description: '"Không tính": sent without an indicator' })
  @OptionalNotNull()
  @IsBoolean()
  isExcluded = false;
}

export class UpdateCashFlowMappingInputDto
  extends CashFlowMappingInputDto
  implements IUpdateCashFlowMappingInput
{
  @ApiProperty({ format: 'date-time', description: '`updatedAt` of the row as it was read' })
  @IsInstant()
  expectedUpdatedAt!: string;
}

export class RemoveCashFlowMappingQueryDto {
  @ApiProperty({ format: 'date-time', description: '`updatedAt` of the row as it was read' })
  @IsInstant()
  expectedUpdatedAt!: string;
}
