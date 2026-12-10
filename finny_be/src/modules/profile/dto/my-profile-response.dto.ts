import { ECompanyRole, ESessionDevice, IProfileEmployment, IProfileRole } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { WorkingCompanyResponseDto } from '../../auth/dto/auth-response.dto';
import { IMyProfileView, IProfileSessionView } from '../profile.view';

class ProfileEmploymentResponseDto implements IProfileEmployment {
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

class ProfileRoleResponseDto implements IProfileRole {
  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ enum: ECompanyRole })
  role!: ECompanyRole;

  @ApiProperty()
  roleName!: string;
}

class ProfileSessionResponseDto implements IProfileSessionView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ESessionDevice })
  device!: ESessionDevice;

  @ApiProperty({ type: String, nullable: true })
  browser!: string | null;

  @ApiProperty({ type: String, nullable: true })
  ip!: string | null;

  @ApiProperty()
  startedAt!: Date;

  @ApiProperty({ description: 'The session ends here at the latest' })
  endsBy!: Date;

  @ApiProperty()
  isCurrent!: boolean;
}

export class MyProfileResponseDto implements IMyProfileView {
  @ApiProperty()
  email!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Empty also when the stored one may no longer be chosen',
  })
  defaultCompanyId!: string | null;

  @ApiProperty({ type: [WorkingCompanyResponseDto] })
  selectableCompanies!: WorkingCompanyResponseDto[];

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'The successful login before the one in use',
  })
  previousLoginAt!: Date | null;

  @ApiProperty({ type: [ProfileEmploymentResponseDto] })
  employments!: ProfileEmploymentResponseDto[];

  @ApiProperty({ type: [ProfileRoleResponseDto] })
  roles!: ProfileRoleResponseDto[];

  @ApiProperty({ type: [ProfileSessionResponseDto] })
  sessions!: ProfileSessionResponseDto[];
}
