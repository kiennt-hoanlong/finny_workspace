import {
  EAccountingPolicyKey,
  IAccountingPolicyChoice,
  IAccountingPolicyYear,
  IApplyPolicyChoiceInput,
  IApplyPolicyYearInput,
  IPolicyChoiceInput,
  IUpdatePolicyChoiceInput,
  POLICY_DEFINITIONS,
  POLICY_LEGAL_BASIS_MAX_LENGTH,
  POLICY_REASON_MAX_LENGTH,
  POLICY_TEXT_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { IsInstant } from '../../../common/decorators/is-instant.decorator';
import { trimText, trimTextOrNull } from '../../../common/dto/transforms';

/**
 * Lựa chọn bước 4. A missing basis, regulation or reason is answered by the field codes of 5a,
 * 5c, 5e, every field at once, and a value too long by its own (MSG-CHUNG-21), so the DTO checks
 * only the shape, and the length of the rest.
 */
class PolicyChoiceInputDto implements IPolicyChoiceInput {
  @ApiProperty({ maxLength: POLICY_TEXT_MAX_LENGTH })
  @Transform(trimText)
  @IsString()
  value!: string;

  @ApiProperty({ maxLength: POLICY_LEGAL_BASIS_MAX_LENGTH })
  @Transform(trimText)
  @IsString()
  @MaxLength(POLICY_LEGAL_BASIS_MAX_LENGTH)
  legalBasis!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  regulationId!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: POLICY_REASON_MAX_LENGTH })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(POLICY_REASON_MAX_LENGTH)
  reason!: string | null;
}

export class UpdatePolicyChoiceDto
  extends PolicyChoiceInputDto
  implements IUpdatePolicyChoiceInput
{
  @ApiProperty({ format: 'date-time', description: '`updatedAt` of the choice as it was read' })
  @IsInstant()
  expectedUpdatedAt!: string;
}

class ApplyPolicyChoiceDto extends PolicyChoiceInputDto implements IApplyPolicyChoiceInput {
  @ApiProperty({ enum: EAccountingPolicyKey })
  @IsEnum(EAccountingPolicyKey)
  key!: EAccountingPolicyKey;
}

/** Lựa chọn bước 3. No body, or no choices, applies what is suggested. */
export class ApplyPolicyYearDto implements IApplyPolicyYearInput {
  @ApiPropertyOptional({ type: ApplyPolicyChoiceDto, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(POLICY_DEFINITIONS.length)
  @ArrayUnique((choice: ApplyPolicyChoiceDto) => choice.key)
  @ValidateNested({ each: true })
  @Type(() => ApplyPolicyChoiceDto)
  choices?: ApplyPolicyChoiceDto[];
}

class PolicyRegulationRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  documentNo!: string;

  @ApiProperty()
  isMissingFile!: boolean;
}

class PolicyChoiceResponseDto implements IAccountingPolicyChoice {
  @ApiProperty({ enum: EAccountingPolicyKey })
  key!: EAccountingPolicyKey;

  @ApiProperty()
  value!: string;

  @ApiProperty()
  legalBasis!: string;

  @ApiPropertyOptional({ type: PolicyRegulationRefDto, nullable: true })
  regulation!: PolicyRegulationRefDto | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ description: 'Dòng 1 and 10 never change' })
  isFixed!: boolean;

  @ApiProperty({ description: 'QT-36 a: the year is applied and has a posted entry' })
  isLocked!: boolean;

  @ApiProperty()
  isAtLaw!: boolean;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: '`null` while the choice is only suggested',
  })
  updatedAt!: string | null;
}

export class PolicyYearResponseDto implements IAccountingPolicyYear {
  @ApiProperty({ format: 'uuid' })
  fiscalYearId!: string;

  @ApiProperty()
  year!: number;

  @ApiProperty({ description: 'Saved values; otherwise the suggestion (QT-36 f)' })
  isApplied!: boolean;

  @ApiProperty({ type: PolicyChoiceResponseDto, isArray: true })
  choices!: PolicyChoiceResponseDto[];
}
