import { ECompanyRole, EUserAccountStatus, IUserListFilters, IUserRoleLabel } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IUserListItemView } from '../user-admin.view';

export class UserRoleLabelResponseDto implements IUserRoleLabel {
  @ApiProperty({ enum: ECompanyRole })
  role!: ECompanyRole;

  @ApiProperty({ description: 'The display name an administrator gave the role' })
  roleName!: string;
}

export class UserListItemResponseDto implements IUserListItemView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ type: String, nullable: true, description: 'At the working company' })
  departmentName!: string | null;

  @ApiProperty({ type: [UserRoleLabelResponseDto], description: 'At the working company' })
  roles!: UserRoleLabelResponseDto[];

  @ApiProperty({ type: Date, nullable: true })
  lastLoginAt!: Date | null;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'End of the temporary password still waiting to be used, past or not',
  })
  temporaryPasswordUntil!: Date | null;

  @ApiProperty({ enum: EUserAccountStatus })
  status!: EUserAccountStatus;
}

class DepartmentOptionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class UserListFiltersResponseDto implements IUserListFilters {
  @ApiProperty({ type: [DepartmentOptionResponseDto] })
  departments!: DepartmentOptionResponseDto[];

  @ApiProperty({ type: [UserRoleLabelResponseDto] })
  roles!: UserRoleLabelResponseDto[];
}
