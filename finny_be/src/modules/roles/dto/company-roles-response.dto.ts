import {
  EAssignBlock,
  ECompanyRole,
  ERoleOptionBlock,
  IAssignedRole,
  ICompanyRoles,
  IRoleConflict,
  IRoleOption,
  ROLE_CONFLICT_CODES,
  TRoleConflictCode,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

// The interfaces of @finny/shared as classes, so Swagger can describe them.

export class AssignedRoleResponseDto implements IAssignedRole {
  @ApiProperty({ enum: ECompanyRole })
  role!: ECompanyRole;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  assignedByName!: string | null;

  @ApiProperty({ format: 'date-time' })
  assignedAt!: string;

  @ApiProperty({ type: [String] })
  headOfDepartmentNames!: string[];

  @ApiProperty()
  canRemove!: boolean;
}

export class RoleConflictResponseDto implements IRoleConflict {
  @ApiProperty({ enum: ROLE_CONFLICT_CODES })
  code!: TRoleConflictCode;

  @ApiProperty({ enum: ECompanyRole, isArray: true })
  roles!: ECompanyRole[];
}

export class RoleOptionResponseDto implements IRoleOption {
  @ApiProperty({ enum: ECompanyRole })
  role!: ECompanyRole;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: ERoleOptionBlock, nullable: true })
  block!: ERoleOptionBlock | null;

  @ApiProperty({ type: RoleConflictResponseDto, nullable: true })
  conflict!: RoleConflictResponseDto | null;
}

export class CompanyRolesResponseDto implements ICompanyRoles {
  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyCode!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty()
  isCompanyActive!: boolean;

  @ApiProperty()
  isDualRoleAllowed!: boolean;

  @ApiProperty({ type: [AssignedRoleResponseDto] })
  roles!: AssignedRoleResponseDto[];

  @ApiProperty({ type: [RoleOptionResponseDto] })
  options!: RoleOptionResponseDto[];

  @ApiProperty({ enum: EAssignBlock, nullable: true })
  assignBlock!: EAssignBlock | null;
}
