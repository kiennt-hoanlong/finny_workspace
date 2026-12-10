import { ESessionDevice } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { WorkingCompanyResponseDto } from '../../auth/dto/auth-response.dto';
import {
  UserEmploymentResponseDto,
  UserRoleResponseDto,
} from '../../users/dto/user-affiliation-response.dto';
import { IMyProfileView, IProfileSessionView } from '../profile.view';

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

  @ApiProperty({ type: [UserEmploymentResponseDto] })
  employments!: UserEmploymentResponseDto[];

  @ApiProperty({ type: [UserRoleResponseDto] })
  roles!: UserRoleResponseDto[];

  @ApiProperty({ type: [ProfileSessionResponseDto] })
  sessions!: ProfileSessionResponseDto[];
}
