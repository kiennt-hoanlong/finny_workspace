import {
  EAuditModule,
  ECompanyRole,
  EHardLock,
  EPermissionAction,
  IRoleCellChange,
  IRoleMatrix,
  IRoleMatrixCell,
  IRoleMatrixPage,
  IRoleMatrixPreview,
  IRoleMatrixSaved,
  IRoleReading,
  IRoleSummary,
  ISaveRoleMatrixInput,
  IUpdateRoleInput,
  ROLE_DESCRIPTION_MAX_LENGTH,
  PERMISSION_CATALOGUE,
  ROLE_NAME_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { trimText, trimTextOrNull } from '../../../common/dto/transforms';

/** Every cell of the matrix: no save changes more, and each cell at most once. */
const CATALOGUE_SIZE = Object.values(PERMISSION_CATALOGUE).flat().length;

export class RoleCellChangeDto implements IRoleCellChange {
  @ApiProperty({ enum: EAuditModule })
  @IsEnum(EAuditModule)
  module!: EAuditModule;

  @ApiProperty({ enum: EPermissionAction })
  @IsEnum(EPermissionAction)
  action!: EPermissionAction;

  @ApiProperty()
  @IsBoolean()
  isOn!: boolean;
}

/** A save of the matrix of one role (FIN-01 UC 4.11, step 5). */
export class SaveRoleMatrixDto implements ISaveRoleMatrixInput {
  @ApiProperty({ description: 'The version the matrix was read at' })
  @IsInt()
  @Min(0)
  version!: number;

  @ApiProperty({ type: [RoleCellChangeDto], maxItems: CATALOGUE_SIZE })
  @IsArray()
  @ArrayMaxSize(CATALOGUE_SIZE)
  @ArrayUnique((change: RoleCellChangeDto) => `${change.module}.${change.action}`)
  @ValidateNested({ each: true })
  @Type(() => RoleCellChangeDto)
  changes!: RoleCellChangeDto[];
}

/** What the form was opened on: compared as it is, so neither trimmed nor checked further. */
export class RoleReadingDto implements IRoleReading {
  @ApiProperty({ maxLength: ROLE_NAME_MAX_LENGTH })
  @IsString()
  @MaxLength(ROLE_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ type: String, nullable: true, maxLength: ROLE_DESCRIPTION_MAX_LENGTH })
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(ROLE_DESCRIPTION_MAX_LENGTH)
  description!: string | null;
}

/** A new display name and description (Bảng 4.11e). */
export class UpdateRoleDto implements IUpdateRoleInput {
  @ApiProperty({ maxLength: ROLE_NAME_MAX_LENGTH })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(ROLE_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ type: String, nullable: true, maxLength: ROLE_DESCRIPTION_MAX_LENGTH })
  @Transform(trimTextOrNull)
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(ROLE_DESCRIPTION_MAX_LENGTH)
  description!: string | null;

  @ApiPropertyOptional({
    type: RoleReadingDto,
    description: 'What the form was opened on; left out, the save is not checked against it',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => RoleReadingDto)
  expected?: RoleReadingDto;
}

// The interfaces of @finny/shared as classes, so Swagger can describe them.

export class RoleSummaryResponseDto implements IRoleSummary {
  @ApiProperty({ enum: ECompanyRole })
  role!: ECompanyRole;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty()
  holderCount!: number;
}

export class RoleMatrixPageResponseDto implements IRoleMatrixPage {
  @ApiProperty({ type: [RoleSummaryResponseDto] })
  roles!: RoleSummaryResponseDto[];

  @ApiProperty()
  canEdit!: boolean;
}

export class RoleMatrixCellResponseDto implements IRoleMatrixCell {
  @ApiProperty({ enum: EAuditModule })
  module!: EAuditModule;

  @ApiProperty({ enum: EPermissionAction })
  action!: EPermissionAction;

  @ApiProperty()
  isOn!: boolean;

  @ApiProperty({ enum: EHardLock, nullable: true })
  hardLock!: EHardLock | null;
}

export class RoleMatrixResponseDto implements IRoleMatrix {
  @ApiProperty({ enum: ECompanyRole })
  role!: ECompanyRole;

  @ApiProperty()
  version!: number;

  @ApiProperty({ type: [RoleMatrixCellResponseDto] })
  cells!: RoleMatrixCellResponseDto[];

  @ApiProperty({
    description:
      'The caller holds the role at some company, so switches no accounting cell on for it (QT-40 e)',
  })
  isHeldByCaller!: boolean;
}

export class RoleMatrixPreviewResponseDto implements IRoleMatrixPreview {
  @ApiProperty({ type: [RoleCellChangeDto] })
  switchedOn!: RoleCellChangeDto[];

  @ApiProperty({ type: [RoleCellChangeDto] })
  switchedOff!: RoleCellChangeDto[];

  @ApiProperty()
  affectedUserCount!: number;
}

export class RoleMatrixSavedResponseDto implements IRoleMatrixSaved {
  @ApiProperty()
  switchedOnCount!: number;

  @ApiProperty()
  switchedOffCount!: number;
}
