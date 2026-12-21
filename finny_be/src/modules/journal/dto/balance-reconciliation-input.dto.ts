import {
  DISCREPANCY_ATTACHMENT_MAX_COUNT,
  DISCREPANCY_NOTE_MAX_LENGTH,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  ERunDiscrepancyList,
  IOpenDiscrepancyListQuery,
  IRecalculateBalancesInput,
  IReconciliationRunDetailQuery,
  IReconciliationRunListQuery,
  IResolveDiscrepancyInput,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { parseBooleanFlag, trimText } from '../../../common/dto/transforms';
import { DAY_PATTERN } from './journal-entry-input.dto';

const OptionalDayField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ type: String, format: 'date', description }),
    IsOptional(),
    Matches(DAY_PATTERN),
    IsISO8601({ strict: true }),
  );

const NoteField = (): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ minLength: 1, maxLength: DISCREPANCY_NOTE_MAX_LENGTH }),
    Transform(trimText),
    IsString(),
    IsNotEmpty(),
    MaxLength(DISCREPANCY_NOTE_MAX_LENGTH),
  );

/** Route 7.3. The lists take a page, never a size: 50 rows (catalogue section 0). */
export class OpenDiscrepancyListQueryDto implements IOpenDiscrepancyListQuery {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

/** Route 7.1. */
export class ReconciliationRunListQueryDto
  extends OpenDiscrepancyListQueryDto
  implements IReconciliationRunListQuery
{
  @OptionalDayField('The first day a run may have started on, in Vietnam time')
  from?: string;

  @OptionalDayField('The last day a run may have started on, in Vietnam time')
  to?: string;

  @ApiPropertyOptional({ enum: Object.values(EReconciliationRunKind) })
  @IsOptional()
  @IsIn(Object.values(EReconciliationRunKind))
  kind?: EReconciliationRunKind;

  @ApiPropertyOptional({ enum: Object.values(EReconciliationRunStatus) })
  @IsOptional()
  @IsIn(Object.values(EReconciliationRunStatus))
  status?: EReconciliationRunStatus;

  @ApiPropertyOptional({ type: Boolean, description: '"Chỉ lượt có dòng lệch chưa xử lý"' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  openOnly?: boolean;
}

/** Route 7.2. */
export class ReconciliationRunDetailQueryDto
  extends OpenDiscrepancyListQueryDto
  implements IReconciliationRunDetailQuery
{
  @ApiPropertyOptional({
    enum: Object.values(ERunDiscrepancyList),
    default: ERunDiscrepancyList.Found,
  })
  @IsOptional()
  @IsIn(Object.values(ERunDiscrepancyList))
  list?: ERunDiscrepancyList;
}

/** Route 7.4. */
export class ResolveDiscrepancyDto implements IResolveDiscrepancyInput {
  @NoteField()
  note!: string;

  /** One too many passes here: the service answers it as `DISCREPANCY_ATTACHMENT_LIMIT`. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    isArray: true,
    maxItems: DISCREPANCY_ATTACHMENT_MAX_COUNT,
    description: 'Files the caller kept with POST /journal-entries/attachments/upload',
  })
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  storedFileIds!: string[];
}

/** Route 7.5. */
export class RecalculateBalancesDto implements IRecalculateBalancesInput {
  @NoteField()
  note!: string;
}
