import {
  APPROVAL_REASON_MAX_LENGTH,
  CASH_SOURCE_ACCOUNT_NUMBER_MAX_LENGTH,
  CASH_SOURCE_BRANCH_MAX_LENGTH,
  CASH_SOURCE_CODE_MAX_LENGTH,
  CASH_SOURCE_CODE_PATTERN,
  CASH_SOURCE_NAME_MAX_LENGTH,
  CASH_SOURCE_WALLET_PROVIDER_MAX_LENGTH,
  CURRENCY_CODE_PATTERN,
  EApprovalRequestKind,
  ECashSourceKind,
  ECashSourceStatus,
  ECashSourceWarning,
  IApprovalSendInput,
  ICashSource,
  ICashSourceCheck,
  ICashSourceInput,
  ICashSourceOptions,
  ICashSourceQuery,
  ICashSourceSaved,
  IChangeCustodianInput,
  ICreateCashSourceInput,
  ISendCashSourceChangeInput,
  ISendCashSourceInput,
  IUpdateCashSourceInput,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { ExpectedVersionDto } from '../../../common/dto/expected-version.dto';
import { parseBooleanFlag, trimText, trimTextOrNull } from '../../../common/dto/transforms';
import { StoredFileResponseDto } from '../../approvals/dto/approval.dto';

/**
 * Bảng 4.16. A missing name or account is answered by the field codes of 3h, 3j, all wrong
 * fields at once (FIN-01 mục 6 dòng 8), so the DTO checks only shape and length.
 */
export class CashSourceInputDto implements ICashSourceInput {
  @ApiProperty({ maxLength: CASH_SOURCE_NAME_MAX_LENGTH })
  @Transform(trimText)
  @IsString()
  @MaxLength(CASH_SOURCE_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ enum: ECashSourceKind })
  @IsEnum(ECashSourceKind)
  kind!: ECashSourceKind;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  bankId!: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: CASH_SOURCE_WALLET_PROVIDER_MAX_LENGTH,
  })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(CASH_SOURCE_WALLET_PROVIDER_MAX_LENGTH)
  walletProvider!: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: CASH_SOURCE_ACCOUNT_NUMBER_MAX_LENGTH,
  })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(CASH_SOURCE_ACCOUNT_NUMBER_MAX_LENGTH)
  accountNumber!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: CASH_SOURCE_BRANCH_MAX_LENGTH })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(CASH_SOURCE_BRANCH_MAX_LENGTH)
  branch!: string | null;

  @ApiProperty({ example: 'VND' })
  @IsString()
  @Matches(CURRENCY_CODE_PATTERN)
  currencyCode!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  accountId!: string;

  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  minBalance!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  maxCashBalance!: number | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  confirmationFileId!: string | null;
}

/** Luồng sửa: the code may be sent but never changes (issue #23). */
export class UpdateCashSourceDto
  extends IntersectionType(CashSourceInputDto, ExpectedVersionDto)
  implements IUpdateCashSourceInput
{
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  code?: string;
}

export class CreateCashSourceDto extends CashSourceInputDto implements ICreateCashSourceInput {
  @ApiProperty({ maxLength: CASH_SOURCE_CODE_MAX_LENGTH, example: 'VCB-HL' })
  @Transform(trimText)
  @IsString()
  @Matches(CASH_SOURCE_CODE_PATTERN)
  @MaxLength(CASH_SOURCE_CODE_MAX_LENGTH)
  code!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  custodianUserId!: string;
}

class SendFieldsDto implements IApprovalSendInput {
  @ApiProperty({ maxLength: APPROVAL_REASON_MAX_LENGTH })
  @IsString()
  reason!: string;

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  evidenceFileIds?: string[];
}

export class SendCashSourceDto extends CreateCashSourceDto implements ISendCashSourceInput {
  @ApiProperty({ maxLength: APPROVAL_REASON_MAX_LENGTH })
  @IsString()
  reason!: string;

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  evidenceFileIds?: string[];
}

/** A change of a source sent to the CEO. */
export class CashSourceSendDto
  extends IntersectionType(SendFieldsDto, ExpectedVersionDto)
  implements ISendCashSourceChangeInput {}

export class ChangeCustodianDto extends CashSourceSendDto implements IChangeCustodianInput {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  custodianUserId!: string;
}

export class CashSourceQueryDto implements ICashSourceQuery {
  @ApiPropertyOptional({ enum: ECashSourceKind })
  @IsOptional()
  @IsEnum(ECashSourceKind)
  kind?: ECashSourceKind;

  @ApiPropertyOptional({ enum: ECashSourceStatus })
  @IsOptional()
  @IsEnum(ECashSourceStatus)
  status?: ECashSourceStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isMissingFile?: boolean;
}

class BankRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  shortName!: string;
}

class CodedAccountDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

class PersonDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fullName!: string;
}

export class CashSourceResponseDto implements ICashSource {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: ECashSourceKind })
  kind!: ECashSourceKind;

  @ApiProperty({ type: BankRefDto, nullable: true })
  bank!: BankRefDto | null;

  @ApiProperty({ type: String, nullable: true })
  walletProvider!: string | null;

  @ApiProperty({ type: String, nullable: true })
  accountNumber!: string | null;

  @ApiProperty()
  isAccountNumberMasked!: boolean;

  @ApiProperty({ type: String, nullable: true })
  branch!: string | null;

  @ApiProperty()
  currencyCode!: string;

  @ApiProperty({ type: CodedAccountDto })
  account!: CodedAccountDto;

  @ApiProperty({ type: PersonDto })
  custodian!: PersonDto;

  @ApiProperty({ type: Number, nullable: true })
  minBalance!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  maxCashBalance!: number | null;

  @ApiProperty({ type: StoredFileResponseDto, nullable: true })
  confirmationFile!: StoredFileResponseDto | null;

  @ApiProperty({ enum: ECashSourceStatus })
  status!: ECashSourceStatus;

  @ApiProperty()
  isMissingFile!: boolean;

  @ApiProperty()
  needsCustodianChange!: boolean;

  @ApiProperty({ enum: EApprovalRequestKind, isArray: true })
  pendingKinds!: EApprovalRequestKind[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  withdrawableRequestId!: string | null;

  @ApiProperty()
  isConfirmed!: boolean;

  @ApiProperty({ description: 'The account is in use and still posted to (Dùng lại 3b)' })
  isAccountUsable!: boolean;

  @ApiProperty({ description: 'The currency is in use (Dùng lại 3a)' })
  isCurrencyActive!: boolean;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class CashSourceCheckResponseDto implements ICashSourceCheck {
  @ApiProperty({ enum: ECashSourceWarning, isArray: true })
  warnings!: ECashSourceWarning[];
}

export class CashSourceSavedResponseDto
  extends CashSourceCheckResponseDto
  implements ICashSourceSaved
{
  @ApiProperty({ type: CashSourceResponseDto })
  source!: CashSourceResponseDto;
}

class AccountOptionDto extends CodedAccountDto {
  @ApiProperty()
  isSuggested!: boolean;
}

export class CashSourceOptionsResponseDto implements ICashSourceOptions {
  @ApiProperty({ type: [AccountOptionDto] })
  accounts!: AccountOptionDto[];

  @ApiProperty({ type: [PersonDto] })
  custodians!: PersonDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  defaultCustodianId!: string | null;
}

export class RevealResponseDto {
  @ApiProperty({ type: String, nullable: true })
  accountNumber!: string | null;
}
