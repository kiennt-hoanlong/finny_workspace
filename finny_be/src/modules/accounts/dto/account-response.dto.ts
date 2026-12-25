import {
  EAccountDueDateSource,
  EAccountTermSplit,
  EAccountType,
  EBalanceNature,
  ECatalogStatus,
  EManualControlLevel,
  IAccountExport,
  IAccountRaisePreview,
  IAccountView,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

/** An account of the chart as the working company sees it. */
export class AccountResponseDto implements IAccountView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: '64171' })
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  nameEn!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  parentId!: string | null;

  @ApiProperty()
  level!: number;

  @ApiProperty({ enum: EAccountType })
  type!: EAccountType;

  @ApiProperty({ enum: EBalanceNature, nullable: true })
  balanceNature!: EBalanceNature | null;

  @ApiProperty()
  tracksPartner!: boolean;

  @ApiProperty()
  tracksForeignCurrency!: boolean;

  @ApiProperty()
  requiresEmployee!: boolean;

  @ApiProperty()
  requiresDepartment!: boolean;

  @ApiProperty()
  requiresProject!: boolean;

  @ApiProperty()
  requiresExpenseItem!: boolean;

  @ApiProperty()
  requiresCashSource!: boolean;

  @ApiProperty()
  isForeignMonetaryItem!: boolean;

  @ApiProperty()
  postingLocked!: boolean;

  @ApiProperty({ enum: EManualControlLevel })
  manualControlLevel!: EManualControlLevel;

  @ApiProperty({ enum: ECatalogStatus })
  status!: ECatalogStatus;

  @ApiProperty({
    enum: EAccountTermSplit,
    description: '"Kỳ hạn": the terms its rows on a report may take',
  })
  termSplit!: EAccountTermSplit;

  @ApiProperty({ description: '"Lấy số từng tài khoản chi tiết" on the reports' })
  balanceBySubAccount!: boolean;

  @ApiProperty({ enum: EAccountDueDateSource, nullable: true })
  dueDateSource!: EAccountDueDateSource | null;

  @ApiProperty({ description: '"Riêng": an own account of the working company' })
  isOwn!: boolean;

  @ApiProperty({ description: '"Được hạch toán" at the working company (QT-07)' })
  isPostable!: boolean;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

/** "Xuất ra Excel" (UC 4.1 bước 6): the head of the file and its rows. */
export class AccountExportResponseDto implements IAccountExport {
  @ApiProperty()
  companyName!: string;

  @ApiProperty({ format: 'date-time' })
  exportedAt!: string;

  @ApiProperty()
  exportedBy!: string;

  @ApiProperty({ type: [AccountResponseDto] })
  rows!: AccountResponseDto[];
}

/** Issue #5: the children a stricter control level would raise, for the confirm dialog. */
export class AccountRaisePreviewResponseDto implements IAccountRaisePreview {
  @ApiProperty({ type: [String], example: ['64171', '64172'] })
  codes!: string[];

  @ApiProperty({ description: 'Own accounts of companies the caller does not see, only counted' })
  otherCompanyCount!: number;
}
