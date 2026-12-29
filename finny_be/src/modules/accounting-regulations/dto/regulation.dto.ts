import {
  ERegulationTopic,
  IAccountingRegulation,
  IAccountingRegulationDetail,
  IRegulationInput,
  IRegulationOption,
  IRegulationQuery,
  IReplacedRegulationFile,
  IUpdateRegulationInput,
  REGULATION_DOCUMENT_NO_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { ExpectedVersionDto } from '../../../common/dto/expected-version.dto';
import { parseBooleanFlag, trimText } from '../../../common/dto/transforms';
import { StoredFileResponseDto } from '../../approvals/dto/approval.dto';

const CALENDAR_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isFilled = (value: unknown): boolean => value !== '';

/**
 * Bảng 4.7a. An empty field is answered by the field codes of 3c, every field at once (FIN-01
 * mục 6 dòng 8), so empty strings pass the shape check.
 */
export class RegulationInputDto implements IRegulationInput {
  @ApiProperty({ maxLength: REGULATION_DOCUMENT_NO_MAX_LENGTH })
  @Transform(trimText)
  @IsString()
  @MaxLength(REGULATION_DOCUMENT_NO_MAX_LENGTH)
  documentNo!: string;

  @ApiProperty({ format: 'date' })
  @IsString()
  @ValidateIf((dto: RegulationInputDto) => isFilled(dto.issuedOn))
  @Matches(CALENDAR_DAY_PATTERN)
  @IsISO8601({ strict: true })
  issuedOn!: string;

  @ApiProperty({ format: 'date' })
  @IsString()
  @ValidateIf((dto: RegulationInputDto) => isFilled(dto.appliesFrom))
  @Matches(CALENDAR_DAY_PATTERN)
  @IsISO8601({ strict: true })
  appliesFrom!: string;

  @ApiProperty({ enum: ERegulationTopic })
  @ValidateIf((dto: RegulationInputDto) => isFilled(dto.topic))
  @IsEnum(ERegulationTopic)
  topic!: ERegulationTopic;

  @ApiProperty()
  @Transform(trimText)
  @IsString()
  content!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  signedFileId!: string | null;
}

export class UpdateRegulationDto
  extends IntersectionType(RegulationInputDto, ExpectedVersionDto)
  implements IUpdateRegulationInput {}

export class RegulationQueryDto implements IRegulationQuery {
  @ApiPropertyOptional({ enum: ERegulationTopic })
  @IsOptional()
  @IsEnum(ERegulationTopic)
  topic?: ERegulationTopic;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isMissingFile?: boolean;
}

export class RegulationResponseDto implements IAccountingRegulation {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  documentNo!: string;

  @ApiProperty({ format: 'date' })
  issuedOn!: string;

  @ApiProperty({ format: 'date' })
  appliesFrom!: string;

  @ApiProperty({ enum: ERegulationTopic })
  topic!: ERegulationTopic;

  @ApiProperty()
  content!: string;

  @ApiPropertyOptional({ type: StoredFileResponseDto, nullable: true })
  signedFile!: StoredFileResponseDto | null;

  @ApiProperty()
  isMissingFile!: boolean;

  @ApiProperty({ description: 'A policy choice or an unlocked account points at it' })
  isReferenced!: boolean;

  @ApiProperty()
  isReferencedByPolicy!: boolean;

  @ApiProperty({ type: String, isArray: true })
  unlockedAccountCodes!: string[];

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

class RegulationPolicyRefDto {
  @ApiProperty()
  year!: number;

  @ApiProperty()
  policyKey!: string;
}

class RegulationAccountRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;
}

class ReplacedFileResponseDto extends StoredFileResponseDto implements IReplacedRegulationFile {
  @ApiProperty({ format: 'date-time' })
  replacedAt!: string;
}

export class RegulationDetailResponseDto
  extends RegulationResponseDto
  implements IAccountingRegulationDetail
{
  @ApiProperty({ type: RegulationPolicyRefDto, isArray: true })
  policyChoices!: RegulationPolicyRefDto[];

  @ApiProperty({ type: RegulationAccountRefDto, isArray: true })
  accounts!: RegulationAccountRefDto[];

  @ApiProperty({ type: ReplacedFileResponseDto, isArray: true })
  replacedFiles!: ReplacedFileResponseDto[];
}

export class RegulationOptionResponseDto implements IRegulationOption {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  documentNo!: string;

  @ApiProperty({ enum: ERegulationTopic })
  topic!: ERegulationTopic;

  @ApiProperty()
  isMissingFile!: boolean;
}
