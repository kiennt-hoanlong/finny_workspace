import {
  EPartnerKind,
  EPartnerSearchMatchField,
  EPartnerSource,
  EPartnerStatus,
  IPartnerSaveMergeSuggestion,
  IPartnerSearchMatch,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';
import {
  IPartnerListItemView,
  IPartnerView,
  IPartnerWithSavedAliasView,
  ISavedPartnerView,
} from '../partner.view';

/** `IPartnerView` as a class, so Swagger can describe it. */
export class PartnerResponseDto implements IPartnerView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'NCC0001' })
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  shortName!: string | null;

  @ApiProperty({
    type: [String],
    description: 'Other names the partner is known by, in alphabetical order.',
  })
  aliases!: string[];

  @ApiProperty({ enum: EPartnerKind })
  kind!: EPartnerKind;

  @ApiProperty()
  isCustomer!: boolean;

  @ApiProperty()
  isSupplier!: boolean;

  @ApiProperty({
    description: 'A foreign partner: the tax code is optional and of any form (QT-04).',
  })
  isForeign!: boolean;

  @ApiProperty({ type: String, nullable: true })
  taxCode!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      "Số giấy tờ: an individual's ID card or passport number; null for an organization.",
  })
  identityNo!: string | null;

  @ApiProperty({
    type: [String],
    description:
      'Số giấy tờ khác (QT-13.3 f): ID numbers of partners merged into this one. Masked for a person.',
  })
  otherIdentityNos!: string[];

  @ApiProperty({ type: String, nullable: true })
  address!: string | null;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'email' })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  contactName!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Days the partner may owe us (account 131), unless a company sets its own term.',
  })
  receivableCreditDays!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Days we may owe the partner (account 331), unless a company sets its own term.',
  })
  payableCreditDays!: number | null;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty({ enum: EPartnerStatus })
  status!: EPartnerStatus;

  @ApiProperty({ enum: EPartnerSource })
  source!: EPartnerSource;

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'The company this partner is: transactions with it are internal.',
  })
  internalCompany!: CodedRefResponseDto | null;

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'Set exactly when `status` is `MERGED`: the partner that replaced this one.',
  })
  mergedInto!: CodedRefResponseDto | null;

  @ApiProperty({ type: [CodedRefResponseDto], description: 'In the order of their codes.' })
  groups!: CodedRefResponseDto[];

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

/** `IPartnerSearchMatch` as a class, so Swagger can describe it. */
export class PartnerSearchMatchResponseDto implements IPartnerSearchMatch {
  @ApiProperty({
    enum: EPartnerSearchMatchField,
    description:
      'MERGED_CODE: the code of a partner merged into this one (UC 4.1 3b). OLD_CODE: a code it ' +
      'had before a code change (3c), or of an Excel row it was chosen for (QT-22 b). The rest are ' +
      'searched only by whoever may edit partners.',
  })
  field!: EPartnerSearchMatchField;

  @ApiProperty({
    example: '0011004567890',
    description: "What matched. A person's ID and account numbers are masked (QT-34 a).",
  })
  value!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Vietcombank',
    description: 'The short name of the bank of a matched account; null for any other field.',
  })
  bankName!: string | null;
}

/** `IPartnerListItemView` as a class, so Swagger can describe it. */
export class PartnerListItemResponseDto extends PartnerResponseDto implements IPartnerListItemView {
  @ApiProperty({
    type: [PartnerSearchMatchResponseDto],
    description:
      'Why a search found the partner, one line each, when its code, name, short name, aliases ' +
      'and tax code do not hold the words. Empty without a search.',
  })
  searchMatches!: PartnerSearchMatchResponseDto[];
}

/** `IPartnerSaveMergeSuggestion` as a class, so Swagger can describe it. */
export class PartnerSaveMergeSuggestionResponseDto implements IPartnerSaveMergeSuggestion {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: CodedRefResponseDto, description: 'The other partner of the pair.' })
  other!: CodedRefResponseDto;
}

/** `ISavedPartnerView` as a class: what a create or an edit of a partner answers. */
export class SavedPartnerResponseDto extends PartnerResponseDto implements ISavedPartnerView {
  @ApiProperty({
    type: [PartnerSaveMergeSuggestionResponseDto],
    description:
      'The merge suggestions waiting for an accountant that this save made, for the message ' +
      'after it (QT-22 f, QT-23 b). Empty when it made none.',
  })
  createdMergeSuggestions!: PartnerSaveMergeSuggestionResponseDto[];
}

/** `IPartnerWithSavedAliasView` as a class: what "Dùng đối tác này" answers. */
export class PartnerWithSavedAliasResponseDto
  extends PartnerResponseDto
  implements IPartnerWithSavedAliasView
{
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Cty Minh An',
    description:
      'The name typed, added as an alias (QT-22 b). Null when it was not: the partner carries it ' +
      'already, or it is only a word such as "Công ty TNHH".',
  })
  savedAlias!: string | null;
}
