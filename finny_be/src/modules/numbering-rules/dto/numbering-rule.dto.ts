import {
  ENumberingRowFilter,
  ENumberResetCycle,
  INumberingRuleInput,
  NUMBERING_PATTERN_MAX_LENGTH,
  NUMBERING_PREFIX_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { IsNumberingPattern } from '../../../common/decorators/is-numbering-pattern.decorator';
import { trimTextOrNull } from '../../../common/dto/transforms';
import { OptionalFlagField } from '../../journal/dto/journal-entry-reads.dto';

/** The largest value of an `Int` column. */
const INT_MAX = 2_147_483_647;

/**
 * Bảng 4.17a, for Thiết lập and Đổi từ ngày. The length, the start number and the prefix a pattern
 * needs are answered by 5d, 5e and 5f, so the DTO checks only their shape.
 */
export class NumberingRuleInputDto implements INumberingRuleInput {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: '`null`: the journal entry numbers (QT-75)',
  })
  @ValidateIf((_dto: object, value: unknown) => value !== null)
  @IsUUID()
  voucherTypeId!: string | null;

  @ApiProperty({ type: String, nullable: true, maxLength: NUMBERING_PREFIX_MAX_LENGTH })
  @Transform(trimTextOrNull)
  @ValidateIf((_dto: object, value: unknown) => value !== null)
  @IsString()
  @MaxLength(NUMBERING_PREFIX_MAX_LENGTH)
  prefix!: string | null;

  @ApiProperty({ maxLength: NUMBERING_PATTERN_MAX_LENGTH, example: '{PREFIX}-{YYYY}-{SEQ}' })
  @IsString()
  @MaxLength(NUMBERING_PATTERN_MAX_LENGTH)
  @IsNumberingPattern()
  pattern!: string;

  @ApiProperty({ description: '3 to 10 (5d)' })
  @IsInt()
  seqLength!: number;

  @ApiProperty({ enum: ENumberResetCycle })
  @IsEnum(ENumberResetCycle)
  resetCycle!: ENumberResetCycle;

  @ApiProperty({ description: '1 or more (5e); 1 for every rule but the first (QT-73 e)' })
  @IsInt()
  @Max(INT_MAX)
  startNumber!: number;

  @ApiProperty({ format: 'date', example: '2027-01-01' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  effectiveFrom!: string;
}

/** 4.17 bước 1: the status filter of the screen. */
export class NumberingScreenQueryDto {
  @ApiPropertyOptional({ enum: ENumberingRowFilter, description: 'Left out: every row' })
  @IsOptional()
  @IsEnum(ENumberingRowFilter)
  filter?: ENumberingRowFilter;
}

/** Đổi từ ngày bước 3: `checkOnly=true` runs the checks and writes nothing. */
export class ChangeFromDateQueryDto {
  @OptionalFlagField('Run the checks of Đổi từ ngày only; nothing is saved')
  checkOnly?: boolean;
}
