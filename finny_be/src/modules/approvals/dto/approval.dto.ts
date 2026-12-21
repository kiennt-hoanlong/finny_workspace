import {
  APPROVAL_REASON_MAX_LENGTH,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  IApprovalDecisionInput,
  IApprovalRequest,
  IApprovalSendInput,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * The send dialog (FIN-21 4.9 bước 2). The reason is checked in the service, so a missing one and
 * one over 500 characters each get their own code (kiểm thêm #5, #12).
 */
export class ApprovalSendDto implements IApprovalSendInput {
  @ApiProperty({ maxLength: APPROVAL_REASON_MAX_LENGTH })
  @IsString()
  reason!: string;

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  evidenceFileIds?: string[];
}

export class ApprovalDecisionDto implements IApprovalDecisionInput {
  @ApiPropertyOptional({ description: 'Required when rejecting (QT-37.5)' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  note?: string;
}

class ApprovalChangeDto {
  @ApiProperty()
  field!: string;

  @ApiProperty({ type: String, nullable: true })
  before!: string | null;

  @ApiProperty({ type: String, nullable: true })
  after!: string | null;
}

class ApprovalPersonDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fullName!: string;
}

class ApprovalCompanyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

class ApprovalFileDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fileName!: string;
}

class ApprovalRightsDto {
  @ApiProperty()
  canDecide!: boolean;

  @ApiProperty()
  canWithdraw!: boolean;
}

/** Bảng 4.9b. */
export class ApprovalResponseDto implements IApprovalRequest {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: ApprovalCompanyDto, nullable: true })
  company!: ApprovalCompanyDto | null;

  @ApiProperty({ enum: EApprovalRequestKind })
  kind!: EApprovalRequestKind;

  @ApiProperty({ enum: EApprovalTargetType })
  targetType!: EApprovalTargetType;

  @ApiProperty({ example: 'VCB-HL' })
  targetLabel!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  targetId!: string | null;

  @ApiProperty({ type: [ApprovalChangeDto] })
  changes!: ApprovalChangeDto[];

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ type: [ApprovalFileDto] })
  evidenceFiles!: ApprovalFileDto[];

  @ApiProperty({ type: ApprovalPersonDto })
  requester!: ApprovalPersonDto;

  @ApiProperty({ format: 'date-time' })
  requestedAt!: string;

  @ApiProperty({ enum: EApprovalRequestStatus })
  status!: EApprovalRequestStatus;

  @ApiProperty({ type: ApprovalPersonDto, nullable: true })
  decidedBy!: ApprovalPersonDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  decidedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  decisionNote!: string | null;

  @ApiProperty()
  isCompanyInactive!: boolean;

  @ApiProperty({ type: ApprovalRightsDto })
  rights!: ApprovalRightsDto;
}

export class ApprovalAccessResponseDto {
  @ApiProperty()
  isVisible!: boolean;
}

export class StoredFileResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  sizeBytes!: number;
}
