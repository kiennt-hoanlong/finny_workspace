import {
  ECatalogStatus,
  ECatalogStatusFilter,
  EEntryAmountMethod,
  ESampleEntryOrigin,
  ICashFlowTarget,
  ISampleEntry,
  ISampleEntryInput,
  ISampleEntryLine,
  ISampleEntryLineInput,
  ISampleEntryListQuery,
  ISampleEntryNextCode,
  ISampleEntryRef,
  IUpdateSampleEntryInput,
  SAMPLE_ENTRY_CODE_MAX_LENGTH,
  SAMPLE_ENTRY_CODE_PATTERN,
  SAMPLE_ENTRY_MAX_LINES,
  SAMPLE_ENTRY_NAME_MAX_LENGTH,
  SAMPLE_ENTRY_TEXT_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  ValidateIf,
} from 'class-validator';
import { trimText, trimTextOrNull } from '../../../common/dto/transforms';
import { CashFlowTargetResponseDto } from '../../cash-flow-mappings/dto/cash-flow-target-response.dto';

/** A field must be sent; `null` says it is empty and skips the checks. */
const isNotNull = (_object: object, value: unknown): boolean => value !== null;

export class SampleEntryQueryDto implements ISampleEntryListQuery {
  @ApiPropertyOptional({ maxLength: SAMPLE_ENTRY_NAME_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(SAMPLE_ENTRY_NAME_MAX_LENGTH)
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  voucherTypeId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  expenseItemId?: string;

  @ApiPropertyOptional({ enum: ESampleEntryOrigin })
  @IsOptional()
  @IsIn(Object.values(ESampleEntryOrigin))
  origin?: ESampleEntryOrigin;

  @ApiPropertyOptional({ enum: ECatalogStatusFilter, default: ECatalogStatusFilter.Active })
  @IsOptional()
  @IsIn(Object.values(ECatalogStatusFilter))
  status?: ECatalogStatusFilter;
}

/** A row of Bảng 4.11b. A missing account is answered with 4c, not as a malformed request. */
export class SampleEntryLineDto implements ISampleEntryLineInput {
  @ApiProperty({ minimum: 1, example: 1 })
  @IsInt()
  @Min(1)
  lineNo!: number;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @ValidateIf(isNotNull)
  @IsUUID()
  debitAccountId!: string | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @ValidateIf(isNotNull)
  @IsUUID()
  creditAccountId!: string | null;

  @ApiProperty({ enum: EEntryAmountMethod, nullable: true })
  @ValidateIf(isNotNull)
  @IsIn(Object.values(EEntryAmountMethod))
  amountMethod!: EEntryAmountMethod | null;

  @ApiProperty({ nullable: true, type: String, maxLength: SAMPLE_ENTRY_TEXT_MAX_LENGTH })
  @Transform(trimTextOrNull)
  @ValidateIf(isNotNull)
  @IsString()
  @MaxLength(SAMPLE_ENTRY_TEXT_MAX_LENGTH)
  description!: string | null;
}

/** "Thêm nghiệp vụ mẫu" (Bảng 4.11a). An empty name is answered with 4d. */
export class SampleEntryInputDto implements ISampleEntryInput {
  @ApiProperty({ maxLength: SAMPLE_ENTRY_CODE_MAX_LENGTH, example: 'NV104' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(SAMPLE_ENTRY_CODE_MAX_LENGTH)
  @Matches(SAMPLE_ENTRY_CODE_PATTERN)
  code!: string;

  @ApiProperty({ maxLength: SAMPLE_ENTRY_NAME_MAX_LENGTH, example: 'Trả tiền thuê kho' })
  @Transform(trimText)
  @IsString()
  @MaxLength(SAMPLE_ENTRY_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @ValidateIf(isNotNull)
  @IsUUID()
  voucherTypeId!: string | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @ValidateIf(isNotNull)
  @IsUUID()
  expenseItemId!: string | null;

  @ApiProperty({ nullable: true, type: String, maxLength: SAMPLE_ENTRY_TEXT_MAX_LENGTH })
  @Transform(trimTextOrNull)
  @ValidateIf(isNotNull)
  @IsString()
  @MaxLength(SAMPLE_ENTRY_TEXT_MAX_LENGTH)
  description!: string | null;

  @ApiProperty({ nullable: true, type: String, maxLength: SAMPLE_ENTRY_TEXT_MAX_LENGTH })
  @Transform(trimTextOrNull)
  @ValidateIf(isNotNull)
  @IsString()
  @MaxLength(SAMPLE_ENTRY_TEXT_MAX_LENGTH)
  keywords!: string | null;

  @ApiProperty({ type: [SampleEntryLineDto] })
  @IsArray()
  @ArrayMaxSize(SAMPLE_ENTRY_MAX_LINES)
  @ValidateNested({ each: true })
  @Type(() => SampleEntryLineDto)
  lines!: SampleEntryLineDto[];
}

/** "Sửa" (4.11 bước 5). */
export class UpdateSampleEntryInputDto
  extends SampleEntryInputDto
  implements IUpdateSampleEntryInput
{
  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  expectedUpdatedAt!: string;
}

class SampleEntryRefResponseDto implements ISampleEntryRef {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
}

class SampleEntryLineResponseDto implements ISampleEntryLine {
  @ApiProperty() lineNo!: number;
  @ApiProperty({ type: SampleEntryRefResponseDto }) debitAccount!: ISampleEntryRef;
  @ApiProperty({ type: SampleEntryRefResponseDto }) creditAccount!: ISampleEntryRef;
  @ApiProperty({ enum: EEntryAmountMethod, nullable: true })
  amountMethod!: EEntryAmountMethod | null;

  @ApiProperty({ nullable: true, type: String }) description!: string | null;
}

export class SampleEntryResponseDto implements ISampleEntry {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: SampleEntryRefResponseDto, nullable: true })
  voucherType!: ISampleEntryRef | null;

  @ApiProperty({ type: SampleEntryRefResponseDto, nullable: true })
  expenseItem!: ISampleEntryRef | null;

  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty({ nullable: true, type: String }) keywords!: string | null;
  @ApiProperty() isSeeded!: boolean;
  @ApiProperty() isUsed!: boolean;
  @ApiProperty({ enum: ECatalogStatus }) status!: ECatalogStatus;
  @ApiProperty({ type: [SampleEntryLineResponseDto] }) lines!: ISampleEntryLine[];
  @ApiProperty({ type: [CashFlowTargetResponseDto] }) cashFlowTargets!: ICashFlowTarget[];
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class SampleEntryNextCodeResponseDto implements ISampleEntryNextCode {
  @ApiProperty({ example: 'NV104' }) code!: string;
}
