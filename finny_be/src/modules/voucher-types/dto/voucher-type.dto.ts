import {
  EAuditModule,
  ECatalogStatus,
  ENumberResetCycle,
  ERetentionPeriod,
  EVoucherTypeStatusFilter,
  IUpdateVoucherAttachmentRuleInput,
  IUpdateVoucherTypeInput,
  IVoucherAttachmentRule,
  IVoucherAttachmentRuleCreateInput,
  IVoucherAttachmentRuleInput,
  IVoucherType,
  IVoucherTypeDetail,
  IVoucherTypeInput,
  IVoucherTypeListQuery,
  NUMBERING_PATTERN_MAX_LENGTH,
  NUMBERING_PREFIX_MAX_LENGTH,
  VOUCHER_TYPE_CODE_MAX_LENGTH,
  VOUCHER_TYPE_CODE_PATTERN,
  VOUCHER_TYPE_NAME_MAX_LENGTH,
  VOUCHER_TYPE_TT99_FORM_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { IsInstant } from '../../../common/decorators/is-instant.decorator';
import { IsNumberingPattern } from '../../../common/decorators/is-numbering-pattern.decorator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimText, trimTextOrNull } from '../../../common/dto/transforms';

/** Bảng 4.10b dòng 3 sets no length; this keeps a note to a few paragraphs. */
const ATTACHMENT_NOTE_MAX_LENGTH = 2000;

/**
 * Bảng 4.10a. A blank name and a missing retention are answered by 3g and 3c, the numbering by
 * 3d, so the DTO lets them through and checks only shape and length.
 */
export class VoucherTypeInputDto implements IVoucherTypeInput {
  @ApiProperty({ maxLength: VOUCHER_TYPE_CODE_MAX_LENGTH, example: 'PC' })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(VOUCHER_TYPE_CODE_MAX_LENGTH)
  @Matches(VOUCHER_TYPE_CODE_PATTERN)
  code!: string;

  @ApiProperty({ maxLength: VOUCHER_TYPE_NAME_MAX_LENGTH, example: 'Phiếu chi' })
  @Transform(trimText)
  @IsString()
  @MaxLength(VOUCHER_TYPE_NAME_MAX_LENGTH)
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: NUMBERING_PREFIX_MAX_LENGTH })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(NUMBERING_PREFIX_MAX_LENGTH)
  defaultPrefix!: string | null;

  @ApiPropertyOptional({ enum: EAuditModule, nullable: true })
  @IsOptional()
  @IsIn(Object.values(EAuditModule))
  moduleCode!: EAuditModule | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: VOUCHER_TYPE_TT99_FORM_MAX_LENGTH,
  })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(VOUCHER_TYPE_TT99_FORM_MAX_LENGTH)
  tt99FormNo!: string | null;

  @ApiProperty()
  @IsBoolean()
  isCustomForm!: boolean;

  @ApiProperty({ enum: ERetentionPeriod, nullable: true })
  // Null is "not chosen", answered by 3c; the key itself is required.
  @ValidateIf((_object: object, value: unknown) => value !== null)
  @IsEnum(ERetentionPeriod)
  retention!: ERetentionPeriod | null;

  @ApiProperty()
  @IsBoolean()
  isDirectPosting!: boolean;

  @ApiProperty({ enum: ENumberResetCycle })
  @IsEnum(ENumberResetCycle)
  defaultResetCycle!: ENumberResetCycle;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: NUMBERING_PATTERN_MAX_LENGTH,
    example: '{PREFIX}-{YYYY}-{SEQ}',
    description: 'Empty: {PREFIX}-{YYYY}-{SEQ} (QT-43 d)',
  })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(NUMBERING_PATTERN_MAX_LENGTH)
  @IsNumberingPattern()
  suggestedPattern!: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Empty: 5 (QT-43 d)' })
  @IsOptional()
  @IsInt()
  suggestedSeqLength!: number | null;

  @ApiPropertyOptional({ description: 'Sent again after the 3b warning, whichever button' })
  @OptionalNotNull()
  @IsBoolean()
  acknowledgeMissingRegulation?: boolean;

  @ApiPropertyOptional({ description: '3b: "Khai báo quy chế" was chosen, not "Vẫn lưu"' })
  @OptionalNotNull()
  @IsBoolean()
  isDeclaringRegulation?: boolean;
}

export class UpdateVoucherTypeDto extends VoucherTypeInputDto implements IUpdateVoucherTypeInput {
  @ApiProperty({ format: 'date-time', description: '`updatedAt` of the type the edit began on' })
  @IsInstant()
  expectedUpdatedAt!: string;
}

export class VoucherTypeQueryDto implements IVoucherTypeListQuery {
  @ApiPropertyOptional({ maxLength: VOUCHER_TYPE_NAME_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(VOUCHER_TYPE_NAME_MAX_LENGTH)
  search?: string;

  @ApiPropertyOptional({ enum: EAuditModule })
  @IsOptional()
  @IsIn(Object.values(EAuditModule))
  moduleCode?: EAuditModule;

  @ApiPropertyOptional({ enum: EVoucherTypeStatusFilter, default: EVoucherTypeStatusFilter.Active })
  @IsOptional()
  @IsEnum(EVoucherTypeStatusFilter)
  status?: EVoucherTypeStatusFilter;
}

export class VoucherAttachmentRuleInputDto implements IVoucherAttachmentRuleInput {
  @ApiProperty()
  @IsBoolean()
  attachmentRequired!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: ATTACHMENT_NOTE_MAX_LENGTH })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(ATTACHMENT_NOTE_MAX_LENGTH)
  note!: string | null;
}

export class UpdateVoucherAttachmentRuleDto
  extends VoucherAttachmentRuleInputDto
  implements IUpdateVoucherAttachmentRuleInput
{
  @ApiProperty({ format: 'date-time', description: '`updatedAt` of the rule as it was read' })
  @IsInstant()
  expectedUpdatedAt!: string;
}

export class VoucherAttachmentRuleCreateDto
  extends VoucherAttachmentRuleInputDto
  implements IVoucherAttachmentRuleCreateInput
{
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  companyId!: string;
}

class CompanyRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class VoucherAttachmentRuleResponseDto implements IVoucherAttachmentRule {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional({ type: CompanyRefDto, nullable: true, description: 'Empty: shared' })
  company!: CompanyRefDto | null;

  @ApiProperty()
  attachmentRequired!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  note!: string | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  requiredSince!: string | null;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class VoucherTypeResponseDto implements IVoucherType {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  defaultPrefix!: string | null;

  @ApiProperty()
  suggestedPattern!: string;

  @ApiProperty()
  suggestedSeqLength!: number;

  @ApiProperty({ enum: ENumberResetCycle })
  defaultResetCycle!: ENumberResetCycle;

  @ApiPropertyOptional({ enum: EAuditModule, nullable: true })
  moduleCode!: EAuditModule | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  tt99FormNo!: string | null;

  @ApiProperty()
  isCustomForm!: boolean;

  @ApiProperty({ enum: ERetentionPeriod })
  retention!: ERetentionPeriod;

  @ApiProperty()
  isDirectPosting!: boolean;

  @ApiProperty()
  isSystem!: boolean;

  @ApiProperty({ enum: ECatalogStatus })
  status!: ECatalogStatus;

  @ApiProperty({ description: 'The shared rule' })
  attachmentRequired!: boolean;

  @ApiProperty({ description: 'QT-02: the code is locked and the type is not deleted' })
  isUsed!: boolean;

  @ApiProperty({ description: '3h: an entry uses it' })
  hasDocuments!: boolean;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class VoucherTypeDetailResponseDto
  extends VoucherTypeResponseDto
  implements IVoucherTypeDetail
{
  @ApiProperty({ type: VoucherAttachmentRuleResponseDto, isArray: true })
  attachmentRules!: VoucherAttachmentRuleResponseDto[];
}
