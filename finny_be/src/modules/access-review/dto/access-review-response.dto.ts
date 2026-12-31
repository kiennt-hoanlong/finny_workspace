import {
  EAttentionNote,
  ECompanyRole,
  ELoginAttemptResult,
  ELoginMethod,
  EReviewAccountStatus,
  ESessionDevice,
  ESessionState,
  IAccessReviewFilters,
  IAccessReviewPrintout,
  IAccessReviewRow,
  IReviewLoginAttempt,
  IReviewSession,
  ISessionReviewFilters,
  ISessionReviewUser,
  ISessionsEnded,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

// The interfaces of @finny/shared as classes, so Swagger can describe them.

export class AccessReviewRowResponseDto implements IAccessReviewRow {
  @ApiProperty()
  key!: string;

  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  userId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  userName!: string | null;

  @ApiProperty({ enum: EReviewAccountStatus, nullable: true })
  accountStatus!: EReviewAccountStatus | null;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ enum: ECompanyRole, nullable: true })
  role!: ECompanyRole | null;

  @ApiProperty({ type: String, nullable: true })
  roleName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  employeeLabel!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'TM-HL Quỹ tiền mặt Hoàn Long' })
  cashSourceLabel!: string | null;

  @ApiProperty({ type: String, nullable: true })
  assignedByName!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  assignedAt!: string | null;

  @ApiProperty({ enum: EAttentionNote, isArray: true })
  notes!: EAttentionNote[];

  @ApiProperty({ description: 'QT-46.6 d: said beside INACTIVE_90_DAYS, no role held has a cell' })
  isRoleWithoutScreen!: boolean;
}

export class AccessReviewPrintoutResponseDto implements IAccessReviewPrintout {
  @ApiProperty({ format: 'date-time' })
  printedAt!: string;

  @ApiProperty({ type: AccessReviewRowResponseDto, isArray: true })
  rows!: AccessReviewRowResponseDto[];
}

class ReviewCompanyOptionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

class ReviewRoleOptionDto {
  @ApiProperty({ enum: ECompanyRole })
  role!: ECompanyRole;

  @ApiProperty()
  name!: string;
}

export class AccessReviewFiltersResponseDto implements IAccessReviewFilters {
  @ApiProperty({ type: [ReviewCompanyOptionDto] })
  companies!: ReviewCompanyOptionDto[];

  @ApiProperty({ type: [ReviewRoleOptionDto] })
  roles!: ReviewRoleOptionDto[];
}

export class ReviewSessionResponseDto implements IReviewSession {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty()
  userName!: string;

  @ApiProperty({ enum: ESessionDevice })
  device!: ESessionDevice;

  @ApiProperty({ type: String, nullable: true })
  browser!: string | null;

  @ApiProperty({ type: String, nullable: true })
  ip!: string | null;

  @ApiProperty({ type: String, nullable: true })
  workingCompanyName!: string | null;

  @ApiProperty({ format: 'date-time' })
  startedAt!: string;

  @ApiProperty({ format: 'date-time' })
  lastActivityAt!: string;

  @ApiProperty({ format: 'date-time' })
  endsBy!: string;

  @ApiProperty({ enum: ESessionState })
  state!: ESessionState;

  @ApiProperty()
  isCurrent!: boolean;

  @ApiProperty()
  canEnd!: boolean;
}

class SessionReviewUserDto implements ISessionReviewUser {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;
}

export class SessionReviewFiltersResponseDto implements ISessionReviewFilters {
  @ApiProperty({ type: [SessionReviewUserDto] })
  users!: SessionReviewUserDto[];
}

export class ReviewLoginAttemptResponseDto implements IReviewLoginAttempt {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  attemptedAt!: string;

  @ApiProperty({ type: String, nullable: true })
  emailInput!: string | null;

  @ApiProperty({ type: String, nullable: true })
  userName!: string | null;

  @ApiProperty({ enum: ELoginMethod })
  method!: ELoginMethod;

  @ApiProperty({ enum: ELoginAttemptResult })
  result!: ELoginAttemptResult;

  @ApiProperty({ type: String, nullable: true })
  failureReason!: string | null;

  @ApiProperty()
  ip!: string;
}

export class SessionsEndedResponseDto implements ISessionsEnded {
  @ApiProperty()
  endedCount!: number;
}
