import {
  EPartnerDuplicateSignal,
  EPartnerMergeSuggestionOrigin,
  IPartnerMovedVoucher,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import { IPartnerMergeSnapshotView, IPartnerMergeView } from '../partner-merge-history.view';
import { PartnerBankAccountResponseDto } from './partner-bank-account-response.dto';
import { PartnerResponseDto } from './partner-response.dto';
import { UserRefResponseDto } from './user-ref-response.dto';

/** A row of "Lịch sử gộp" (UC 4.3 step 6). */
export class PartnerMergeResponseDto implements IPartnerMergeView {
  @ApiProperty({ format: 'uuid', description: 'The suggestion that was confirmed' })
  id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  mergedAt!: Date;

  @ApiProperty({ type: CodedRefResponseDto })
  merged!: CodedRefResponseDto;

  @ApiProperty({ type: CodedRefResponseDto })
  kept!: CodedRefResponseDto;

  @ApiProperty({
    enum: EPartnerDuplicateSignal,
    isArray: true,
    description: 'What the two shared when it was suggested, strongest first',
  })
  signals!: EPartnerDuplicateSignal[];

  @ApiProperty({ description: 'Both are marked as the same company of the group (QT-06 c)' })
  sharesInternalCompany!: boolean;

  @ApiProperty({
    enum: EPartnerMergeSuggestionOrigin,
    description: 'The basis of a pair that shared nothing',
  })
  origin!: EPartnerMergeSuggestionOrigin;

  @ApiProperty({ type: UserRefResponseDto, nullable: true })
  confirmedBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, nullable: true })
  verificationNote!: string | null;

  @ApiProperty({ description: 'The vouchers not posted yet that moved to the partner kept' })
  movedVoucherCount!: number;
}

export class PartnerMovedVoucherResponseDto implements IPartnerMovedVoucher {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Phiếu kế toán' })
  voucherType!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'BT-2027-00021',
    description: 'Of the entry once posted, else of the voucher',
  })
  number!: string | null;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty({ example: 20_000_000 })
  amount!: number;

  @ApiProperty({ example: 'Hoàn Long' })
  companyName!: string;
}

/** "Xem bản chụp" of a merge. */
export class PartnerMergeSnapshotResponseDto implements IPartnerMergeSnapshotView {
  @ApiProperty({ type: PartnerResponseDto, description: 'The partner merged, just before' })
  partner!: PartnerResponseDto;

  @ApiProperty({ type: [PartnerBankAccountResponseDto] })
  bankAccounts!: PartnerBankAccountResponseDto[];

  @ApiProperty({
    type: [PartnerMovedVoucherResponseDto],
    description:
      'Those moved, as they stand now, at the companies whose directory the caller views',
  })
  vouchers!: PartnerMovedVoucherResponseDto[];

  @ApiProperty({ description: 'The others moved: not viewed by the caller, or deleted since' })
  unlistedVoucherCount!: number;
}
