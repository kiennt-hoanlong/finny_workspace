import {
  EPartnerDuplicateSignal,
  EPartnerIdentityField,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerStatus,
  IPartnerCompanyBalance,
  IPartnerMergeImpact,
  IPartnerMergeSuggestionPartnerRef,
  IPartnerMergeSuggestionViewer,
  IPartnerVoucherCount,
} from '@finny/shared';
import { ApiProperty, OmitType } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import {
  ICreatePartnerMergeSuggestionResultView,
  IPartnerMergeDecisionView,
  IPartnerMergeSideView,
  IPartnerMergeSuggestionSummaryView,
  IPartnerMergeSuggestionView,
} from '../partner-merge-suggestion.view';
import { PartnerBankAccountResponseDto } from './partner-bank-account-response.dto';
import { PartnerResponseDto } from './partner-response.dto';
import { UserRefResponseDto } from './user-ref-response.dto';

/** The view types below as classes, so Swagger can describe them. */
export class PartnerMergeSuggestionPartnerRefResponseDto
  extends CodedRefResponseDto
  implements IPartnerMergeSuggestionPartnerRef
{
  @ApiProperty({ enum: EPartnerStatus })
  status!: EPartnerStatus;
}

export class PartnerMergeSuggestionSummaryResponseDto implements IPartnerMergeSuggestionSummaryView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    type: PartnerMergeSuggestionPartnerRefResponseDto,
    description: 'The partner the suggestion started from.',
  })
  first!: PartnerMergeSuggestionPartnerRefResponseDto;

  @ApiProperty({ type: PartnerMergeSuggestionPartnerRefResponseDto })
  second!: PartnerMergeSuggestionPartnerRefResponseDto;

  @ApiProperty({
    enum: EPartnerDuplicateSignal,
    isArray: true,
    description: 'The QT-21 signals the pair shared when it was suggested, strongest first.',
  })
  signals!: EPartnerDuplicateSignal[];

  @ApiProperty({
    description:
      'Both partners are marked as the same company of the group, which counts as one tax code (QT-06 c).',
  })
  sharesInternalCompany!: boolean;

  @ApiProperty({ enum: EPartnerMergeSuggestionOrigin })
  origin!: EPartnerMergeSuggestionOrigin;

  @ApiProperty({
    type: UserRefResponseDto,
    nullable: true,
    description: 'Empty when the system scan made it.',
  })
  createdBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ enum: EPartnerMergeSuggestionStatus })
  status!: EPartnerMergeSuggestionStatus;
}

export class PartnerCompanyBalanceResponseDto implements IPartnerCompanyBalance {
  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'Empty: the companies where the caller holds no role, together.',
  })
  company!: CodedRefResponseDto | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description: 'A balance is open there, not only drafts. Empty without a company.',
  })
  hasBalance!: boolean | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The accounts where the partner stands on the debit side, in dong. Empty: hidden.',
  })
  receivable!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The accounts where it stands on the credit side, never set off. Empty: hidden.',
  })
  payable!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  unpostedVoucherCount!: number | null;
}

export class PartnerVoucherCountResponseDto implements IPartnerVoucherCount {
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The name of the voucher type. Empty: drafts that have none yet.',
  })
  voucherType!: string | null;

  @ApiProperty()
  count!: number;
}

export class PartnerMergeImpactResponseDto implements IPartnerMergeImpact {
  @ApiProperty({
    type: [PartnerVoucherCountResponseDto],
    description: 'The draft entries that would move to the partner kept, by voucher type.',
  })
  unpostedVouchers!: PartnerVoucherCountResponseDto[];

  @ApiProperty()
  postedVoucherCount!: number;

  @ApiProperty({
    type: [String],
    description: "This partner's name and aliases the partner kept does not carry yet.",
  })
  aliasesAdded!: string[];
}

export class PartnerMergeSideResponseDto implements IPartnerMergeSideView {
  @ApiProperty({ type: PartnerResponseDto })
  partner!: PartnerResponseDto;

  @ApiProperty({ type: [PartnerBankAccountResponseDto] })
  bankAccounts!: PartnerBankAccountResponseDto[];

  @ApiProperty({
    type: [PartnerCompanyBalanceResponseDto],
    description: 'QT-11.1 b: the companies where something is open. Empty: none.',
  })
  balances!: PartnerCompanyBalanceResponseDto[];

  @ApiProperty({
    type: PartnerMergeImpactResponseDto,
    description: 'If this partner is the one merged, the other being kept.',
  })
  ifMerged!: PartnerMergeImpactResponseDto;
}

export class PartnerMergeDecisionResponseDto implements IPartnerMergeDecisionView {
  @ApiProperty({
    type: UserRefResponseDto,
    nullable: true,
    description: 'Empty: closed by the system, a partner of the pair having been merged elsewhere.',
  })
  decidedBy!: UserRefResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time' })
  decidedAt!: Date;

  @ApiProperty({ type: String, nullable: true })
  rejectReason!: string | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  mergedElsewhereInto!: CodedRefResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  kept!: CodedRefResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  merged!: CodedRefResponseDto | null;

  @ApiProperty({ type: Number, nullable: true })
  movedVoucherCount!: number | null;

  @ApiProperty({ type: String, nullable: true })
  verificationNote!: string | null;

  @ApiProperty({
    type: [CodedRefResponseDto],
    description: 'Confirmed: the companies whose MISA the partners are to be merged in too.',
  })
  misaCompanies!: CodedRefResponseDto[];
}

export class PartnerMergeSuggestionViewerResponseDto implements IPartnerMergeSuggestionViewer {
  @ApiProperty({
    description:
      'The suggestion waits, and the caller is an accountant or chief accountant of the ' +
      'working company, which is active.',
  })
  canDecide!: boolean;
}

export class PartnerMergeSuggestionResponseDto
  extends OmitType(PartnerMergeSuggestionSummaryResponseDto, ['first', 'second'] as const)
  implements IPartnerMergeSuggestionView
{
  @ApiProperty({ type: PartnerMergeSideResponseDto })
  first!: PartnerMergeSideResponseDto;

  @ApiProperty({ type: PartnerMergeSideResponseDto })
  second!: PartnerMergeSideResponseDto;

  @ApiProperty({ format: 'uuid', description: 'The partner created first, chosen beforehand.' })
  suggestedKeepId!: string;

  @ApiProperty({
    enum: EPartnerIdentityField,
    isArray: true,
    description: 'Confirming needs a verification note when this is not empty.',
  })
  identityMismatches!: EPartnerIdentityField[];

  @ApiProperty({ description: 'Confirming is refused, rejecting is not.' })
  isBlockedByInternalCompany!: boolean;

  @ApiProperty({ type: PartnerMergeDecisionResponseDto, nullable: true })
  decision!: PartnerMergeDecisionResponseDto | null;

  @ApiProperty({ type: PartnerMergeSuggestionViewerResponseDto })
  viewer!: PartnerMergeSuggestionViewerResponseDto;
}

export class CreatePartnerMergeSuggestionResultResponseDto implements ICreatePartnerMergeSuggestionResultView {
  @ApiProperty({ type: PartnerMergeSuggestionResponseDto })
  suggestion!: PartnerMergeSuggestionResponseDto;

  @ApiProperty({ description: 'The pair already had a suggestion waiting: this is that one.' })
  isExisting!: boolean;
}
