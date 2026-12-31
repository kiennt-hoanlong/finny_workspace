import {
  ELastHolderKind,
  EUserAccountStatus,
  ILastHolder,
  IUserActions,
  IUserResignation,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { WorkingCompanyResponseDto } from '../../auth/dto/auth-response.dto';
import { LarkLinkResponseDto } from '../../lark-links/dto/lark-link.dto';
import { IUserDetailView, IUserTemporaryLockView } from '../user-admin.view';
import { UserRoleResponseDto } from './user-affiliation-response.dto';

class UserActionsResponseDto implements IUserActions {
  @ApiProperty()
  canEdit!: boolean;

  @ApiProperty({ description: '`false` with `canEdit`: the email is read-only (UC 4.4, 3e)' })
  canChangeEmail!: boolean;

  @ApiProperty()
  canReissuePassword!: boolean;

  @ApiProperty()
  canLock!: boolean;

  @ApiProperty()
  canUnlock!: boolean;

  @ApiProperty({
    description: 'Instead of `canUnlock` on an account locked in an emergency (UC 4.5, M1b)',
  })
  isUnlockByDocumentOnly!: boolean;

  @ApiProperty()
  canRemoveTempLock!: boolean;

  @ApiProperty()
  canEmergencyLock!: boolean;

  @ApiProperty()
  canEndSessions!: boolean;

  @ApiProperty({ description: '"Gỡ liên kết Lark": the account has a link the caller may remove' })
  canRemoveLarkLink!: boolean;
}

class LastHolderResponseDto implements ILastHolder {
  @ApiProperty({ enum: ELastHolderKind })
  kind!: ELastHolderKind;

  @ApiProperty({ type: [String] })
  companyNames!: string[];
}

class UserTemporaryLockResponseDto implements IUserTemporaryLockView {
  @ApiProperty()
  ip!: string;

  @ApiProperty()
  lockedAt!: Date;

  @ApiProperty()
  lockedUntil!: Date;

  @ApiProperty({ description: 'How many wrong passwords in a row started the lock (QT-05 b)' })
  failedAttempts!: number;
}

class UserResignationResponseDto implements IUserResignation {
  @ApiProperty()
  employeeCode!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ format: 'date' })
  resignationDate!: string;
}

export class UserDetailResponseDto implements IUserDetailView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  defaultCompanyId!: string | null;

  @ApiProperty({ type: [WorkingCompanyResponseDto] })
  selectableCompanies!: WorkingCompanyResponseDto[];

  @ApiProperty({ enum: EUserAccountStatus })
  status!: EUserAccountStatus;

  @ApiProperty({ type: Date, nullable: true })
  lockedAt!: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  lastLoginAt!: Date | null;

  @ApiProperty({ type: String, nullable: true, description: "At the caller's working company" })
  departmentName!: string | null;

  @ApiProperty({ type: String, nullable: true, description: "At the caller's working company" })
  jobTitle!: string | null;

  @ApiProperty({
    type: [UserTemporaryLockResponseDto],
    description: 'The pairs of the email and an IP address locked now, the one ending first on top',
  })
  temporaryLocks!: UserTemporaryLockResponseDto[];

  @ApiProperty({ type: [UserResignationResponseDto], description: 'Employee records that ended' })
  resignations!: UserResignationResponseDto[];

  @ApiProperty({ description: 'Has employee records, and every one of them has ended' })
  hasResigned!: boolean;

  @ApiProperty({ description: 'Sent back with an edit' })
  updatedAt!: Date;

  @ApiProperty()
  isSelf!: boolean;

  @ApiProperty()
  openSessionCount!: number;

  @ApiProperty({ type: [UserRoleResponseDto] })
  roles!: UserRoleResponseDto[];

  @ApiProperty({ type: LarkLinkResponseDto, nullable: true })
  larkLink!: LarkLinkResponseDto | null;

  @ApiProperty({ type: UserActionsResponseDto })
  actions!: UserActionsResponseDto;

  @ApiProperty({
    description: 'Holds "Xem báo cáo" and has no employee record at any company (UC 4.5, step 3)',
  })
  isReportViewerWithoutEmployee!: boolean;

  @ApiProperty({
    type: [LastHolderResponseDto],
    description: 'Not empty: a manual lock is refused, for these reasons',
  })
  lockBlockers!: LastHolderResponseDto[];

  @ApiProperty({
    type: [String],
    description: 'Companies an emergency lock would leave without an active administrator',
  })
  lastAdministratorOf!: string[];
}
