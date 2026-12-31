import {
  ENoticeGroup,
  ENoticeOpening,
  ENoticeReason,
  ENoticeResendResult,
  ENoticeStatus,
  ILarkPauseWarning,
  INoticeDetail,
  INoticeFilterCompany,
  INoticeFilterRecipient,
  INoticeFilters,
  INoticeListItem,
  INoticeOpening,
  INoticeResendBatch,
  INoticeResendOutcome,
  INoticeWarning,
  NOTICE_GENERAL_REASONS,
  TNoticeGeneralReason,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

// The interfaces of @finny/shared as classes, so Swagger can describe them.

export class NoticeListItemResponseDto implements INoticeListItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty()
  recipientName!: string;

  @ApiProperty({ type: String, nullable: true })
  companyName!: string | null;

  @ApiProperty({ enum: ENoticeGroup })
  group!: ENoticeGroup;

  @ApiProperty()
  title!: string;

  @ApiProperty({ enum: ENoticeStatus })
  status!: ENoticeStatus;

  @ApiProperty({ enum: ENoticeReason, nullable: true })
  reason!: ENoticeReason | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  sentAt!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  readAt!: string | null;

  @ApiProperty()
  canResend!: boolean;

  @ApiProperty()
  isBeingSent!: boolean;

  @ApiProperty({ type: String, nullable: true })
  lostRoleName!: string | null;
}

export class NoticeDetailResponseDto extends NoticeListItemResponseDto implements INoticeDetail {
  @ApiProperty({ type: String, nullable: true })
  sentByRoleName!: string | null;

  @ApiProperty()
  eventKey!: string;

  @ApiProperty()
  body!: string;

  @ApiProperty({ type: String, nullable: true })
  recordLabel!: string | null;

  @ApiProperty()
  autoRetries!: number;

  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  firstSilentAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  providerMessageId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  larkAccount!: string | null;
}

class NoticeFilterRecipientDto implements INoticeFilterRecipient {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

class NoticeFilterCompanyDto implements INoticeFilterCompany {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

class NoticeWarningDto implements INoticeWarning {
  @ApiProperty()
  count!: number;

  @ApiProperty({ format: 'date-time' })
  since!: string;
}

export class NoticeFiltersResponseDto implements INoticeFilters {
  @ApiProperty({ type: [NoticeFilterRecipientDto] })
  recipients!: NoticeFilterRecipientDto[];

  @ApiProperty({ type: [NoticeFilterCompanyDto] })
  companies!: NoticeFilterCompanyDto[];

  @ApiProperty()
  canResend!: boolean;

  @ApiProperty({ type: NoticeWarningDto, nullable: true })
  warning!: NoticeWarningDto | null;
}

export class NoticeResendOutcomeResponseDto implements INoticeResendOutcome {
  @ApiProperty({ enum: ENoticeResendResult })
  result!: ENoticeResendResult;

  @ApiProperty({ enum: ENoticeReason, nullable: true })
  reason!: ENoticeReason | null;

  @ApiProperty()
  isPaused!: boolean;
}

export class NoticeResendBatchResponseDto implements INoticeResendBatch {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  isFinished!: boolean;

  @ApiProperty()
  sent!: number;

  @ApiProperty()
  failed!: number;

  @ApiProperty()
  waiting!: number;

  @ApiProperty()
  stopped!: number;

  @ApiProperty()
  locked!: number;

  @ApiProperty()
  skipped!: number;
}

export class LarkPauseWarningResponseDto implements ILarkPauseWarning {
  @ApiProperty({ format: 'date-time' })
  since!: string;

  @ApiProperty({ enum: NOTICE_GENERAL_REASONS })
  reason!: TNoticeGeneralReason;

  @ApiProperty()
  waitingCount!: number;
}

class NoticeOpeningCompanyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class NoticeOpeningResponseDto implements INoticeOpening {
  @ApiProperty({ enum: ENoticeOpening })
  result!: ENoticeOpening;

  @ApiProperty({ type: String, nullable: true })
  path!: string | null;

  @ApiProperty({ type: NoticeOpeningCompanyDto, nullable: true })
  switchTo!: NoticeOpeningCompanyDto | null;

  @ApiProperty({ type: String, nullable: true })
  recordLabel!: string | null;
}
