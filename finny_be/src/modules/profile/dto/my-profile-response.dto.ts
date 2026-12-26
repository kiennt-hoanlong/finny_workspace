import {
  IProfileCashSource,
  EPayrollRequestKind,
  ESessionDevice,
  IProfilePendingRequest,
  IProfilePersonalData,
  IProfileRejectedRequest,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { WorkingCompanyResponseDto } from '../../auth/dto/auth-response.dto';
import { PayrollAccountResponseDto } from '../../employees/dto/employee-response.dto';
import {
  UserEmploymentResponseDto,
  UserRoleResponseDto,
} from '../../users/dto/user-affiliation-response.dto';
import { IMyProfileView, IProfileSessionView } from '../profile.view';

class OwnPendingRequestResponseDto implements IProfilePendingRequest {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EPayrollRequestKind })
  kind!: EPayrollRequestKind;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;

  @ApiProperty({ description: 'The caller sent it (QT-44.6 c)' })
  canWithdraw!: boolean;
}

class OwnRejectedRequestResponseDto implements IProfileRejectedRequest {
  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;

  @ApiProperty()
  reason!: string;
}

class ProfilePersonalDataResponseDto implements IProfilePersonalData {
  @ApiProperty({ format: 'uuid' })
  employeeId!: string;

  @ApiProperty()
  employeeCode!: string;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ description: 'QT-16.2 a: nothing is sent or withdrawn while it is not' })
  isCompanyActive!: boolean;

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

  @ApiProperty({
    type: OwnRejectedRequestResponseDto,
    nullable: true,
    description: 'Only while the latest request of the record is a rejected one',
  })
  lastRejectedRequest!: OwnRejectedRequestResponseDto | null;

  @ApiProperty({ description: 'An active company and nothing waiting' })
  canSubmitPayrollRequest!: boolean;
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
