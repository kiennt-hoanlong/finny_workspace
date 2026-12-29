import {
  ECompanyRole,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  IPartnerCodeChangeCompany,
  IPartnerCodeChangePreview,
  IPartnerCodeChangeViewer,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import { ApiProperty, PickType } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import { IPartnerCodeChangeStepView, IPartnerCodeChangeView } from '../partner-code-change.view';
import { UserRefResponseDto } from './user-ref-response.dto';

const STEP_ROLES = [...PARTNER_CODE_CHANGE_STEP_ROLES];

/** The view types below as classes, so Swagger can describe them. */
export class PartnerCodeChangeCompanyResponseDto
  extends CodedRefResponseDto
  implements IPartnerCodeChangeCompany
{
  @ApiProperty({
    description: 'While false, nobody decides or withdraws the request (UC 4.10 4f).',
  })
  isActive!: boolean;
}

export class PartnerCodeChangeStepResponseDto implements IPartnerCodeChangeStepView {
  @ApiProperty({ enum: STEP_ROLES })
  role!: TPartnerCodeChangeStepRole;

  @ApiProperty({
    type: CodedRefResponseDto,
    description:
      "The company whose holders of `role` decide: the request's company, or for the CEO step " +
      'the one it passed to when nobody of the request company could decide it, except the ' +
      'submitter or whoever approved the step before (QT-24.2 b, d, QT-24.3 e).',
  })
  company!: CodedRefResponseDto;

  @ApiProperty({ enum: EPartnerCodeChangeStepStatus })
  status!: EPartnerCodeChangeStepStatus;

  @ApiProperty({
    enum: EPartnerCodeChangeSkipReason,
    nullable: true,
    description: 'Set exactly when `status` is SKIPPED.',
  })
  skipReason!: EPartnerCodeChangeSkipReason | null;

  @ApiProperty({
    type: UserRefResponseDto,
    nullable: true,
    description: 'Set exactly when `status` is APPROVED or REJECTED, as `decidedAt`.',
  })
  decidedBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  decidedAt!: Date | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Set exactly when `status` is REJECTED.',
  })
  rejectReason!: string | null;
}

export class PartnerCodeChangeViewerResponseDto implements IPartnerCodeChangeViewer {
  @ApiProperty({
    description: 'The caller sent the request, it waits, and its company is active (QT-24.1 c).',
  })
  canWithdraw!: boolean;

  @ApiProperty({
    enum: STEP_ROLES,
    nullable: true,
    description:
      'The step the caller may approve or reject now. The CEO step of their own request, or of ' +
      'one whose chief accountant step they approved, only when nobody else can decide it ' +
      '(QT-24.2 d, QT-24.3 e).',
  })
  decidableRole!: TPartnerCodeChangeStepRole | null;

  @ApiProperty({
    description:
      'The CEO step waits for another CEO: the caller would decide it, had they not approved the ' +
      'chief accountant step (UC 4.10 4d).',
  })
  isKeptOffCeoStep!: boolean;
}

export class PartnerCodeChangeResponseDto implements IPartnerCodeChangeView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    type: CodedRefResponseDto,
    description: 'With the code it carries now: the new one once the request is approved.',
  })
  partner!: CodedRefResponseDto;

  @ApiProperty({ example: 'DT00126' })
  oldCode!: string;

  @ApiProperty({ example: 'DT00200' })
  newCode!: string;

  @ApiProperty({ example: 'Khớp mã bên MISA' })
  reason!: string;

  @ApiProperty({ enum: EPartnerCodeChangeStatus })
  status!: EPartnerCodeChangeStatus;

  @ApiProperty({
    type: PartnerCodeChangeCompanyResponseDto,
    description: "The submitter's working company when sending (QT-24.2 a).",
  })
  company!: PartnerCodeChangeCompanyResponseDto;

  @ApiProperty({ type: UserRefResponseDto })
  submittedBy!: UserRefResponseDto;

  @ApiProperty({
    enum: ECompanyRole,
    isArray: true,
    description: "The submitter's roles at the company when sending.",
  })
  submitterRoles!: ECompanyRole[];

  @ApiProperty({ type: String, format: 'date-time' })
  submittedAt!: Date;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When the request left PENDING.',
  })
  closedAt!: Date | null;

  @ApiProperty({
    type: PartnerCodeChangeStepResponseDto,
    isArray: true,
    description: "Always both steps, the chief accountant's first.",
  })
  steps!: PartnerCodeChangeStepResponseDto[];

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'Set when the request was rejected because the partner was merged (QT-13.6 a).',
  })
  mergedInto!: CodedRefResponseDto | null;

  @ApiProperty({
    description:
      'The partner was deleted: a request waiting was rejected then, "Đối tác đã bị xóa" (QT-12 c).',
  })
  isPartnerDeleted!: boolean;

  @ApiProperty({
    type: CodedRefResponseDto,
    isArray: true,
    description:
      'Empty until the request is approved; then the companies whose MISA needs the new code ' +
      'too (QT-25 d).',
  })
  misaCompanies!: CodedRefResponseDto[];

  @ApiProperty({ type: PartnerCodeChangeViewerResponseDto })
  viewer!: PartnerCodeChangeViewerResponseDto;
}

export class PartnerCodeChangePreviewStepResponseDto extends PickType(
  PartnerCodeChangeStepResponseDto,
  ['role', 'company', 'skipReason'] as const,
) {}

export class PartnerCodeChangePreviewResponseDto implements IPartnerCodeChangePreview {
  @ApiProperty({ type: PartnerCodeChangeCompanyResponseDto })
  company!: PartnerCodeChangeCompanyResponseDto;

  @ApiProperty({
    type: PartnerCodeChangePreviewStepResponseDto,
    isArray: true,
    description: 'A step whose `skipReason` is null would run.',
  })
  steps!: PartnerCodeChangePreviewStepResponseDto[];
}
