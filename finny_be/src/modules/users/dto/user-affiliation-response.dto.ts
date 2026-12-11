import { ECompanyRole, IProfileEmployment, IProfileRole } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

export class UserEmploymentResponseDto implements IProfileEmployment {
  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty()
  departmentName!: string;

  @ApiProperty({ type: String, nullable: true })
  jobTitle!: string | null;

  @ApiProperty({ type: [String], description: 'Departments of that company the user heads' })
  headOf!: string[];

  @ApiProperty({ type: String, format: 'date', nullable: true })
  resignationDate!: string | null;
}

export class UserRoleResponseDto implements IProfileRole {
  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ enum: ECompanyRole })
  role!: ECompanyRole;

  @ApiProperty()
  roleName!: string;
}
