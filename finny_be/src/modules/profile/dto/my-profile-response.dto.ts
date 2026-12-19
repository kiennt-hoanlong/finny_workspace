import {
  IProfileCashSource,
  EPayrollRequestKind,
  ESessionDevice,
  IProfilePersonalData,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { WorkingCompanyResponseDto } from '../../auth/dto/auth-response.dto';
import { PayrollAccountResponseDto } from '../../employees/dto/employee-response.dto';
import {
  UserEmploymentResponseDto,
  UserRoleResponseDto,
} from '../../users/dto/user-affiliation-response.dto';
import { IMyProfileView, IProfileSessionView } from '../profile.view';

class OwnPendingRequestResponseDto {
  @ApiProperty({ enum: EPayrollRequestKind })
  kind!: EPayrollRequestKind;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;
}

class ProfilePersonalDataResponseDto implements IProfilePersonalData {
  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ type: PayrollAccountResponseDto, nullable: true })
  payrollAccount!: PayrollAccountResponseDto | null;

  @ApiProperty({ type: String, nullable: true, description: 'Masked' })
  citizenId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Masked' })
  personalTaxCode!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Masked' })
  socialInsuranceNo!: string | null;

  @ApiProperty({ type: OwnPendingRequestResponseDto, nullable: true })
  pendingRequest!: OwnPendingRequestResponseDto | null;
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

export class ProfileCashSourceResponseDto implements IProfileCashSource {
  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ example: 'TM-HL Quỹ tiền mặt Hoàn Long' })
  label!: string;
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

  @ApiProperty({ type: [ProfilePersonalDataResponseDto], description: 'Masked; QT-21 j' })
  personalData!: ProfilePersonalDataResponseDto[];

  @ApiProperty({ type: [UserRoleResponseDto] })
  roles!: UserRoleResponseDto[];

  @ApiProperty({ type: [ProfileCashSourceResponseDto], description: 'FIN-02 QT-80' })
  custodianOf!: ProfileCashSourceResponseDto[];

  @ApiProperty({ type: [ProfileSessionResponseDto] })
  sessions!: ProfileSessionResponseDto[];
}
