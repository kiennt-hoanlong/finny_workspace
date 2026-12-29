import {
  EPartnerKind,
  EPartnerSource,
  ICreatePartnerInput,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_DUPLICATE_SUGGESTIONS_MAX,
  PARTNER_EMAIL_MAX_LENGTH,
  PARTNER_GROUPS_MAX,
  PARTNER_IDENTITY_NO_MAX_LENGTH,
  PARTNER_IDENTITY_NO_PATTERN,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_NOTE_MAX_LENGTH,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_SHORT_NAME_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
  TPartnerFormSource,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { EmailField } from '../../../common/decorators/email-field.decorator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimText } from '../../../common/dto/transforms';
import {
  OptionalCodeField,
  OptionalTextField,
  toIdentityNoOrNull,
  toTaxCodeOrNull,
} from './partner-fields';

export class CreatePartnerDto implements ICreatePartnerInput {
  @OptionalCodeField(
    PARTNER_CODE_MAX_LENGTH,
    'Trimmed and turned to upper case before it is checked. Left out, blank or null: the partner ' +
      'is given the next DT code when it is saved (QT-02).',
  )
  code?: string | null;

  @ApiProperty({ maxLength: PARTNER_NAME_MAX_LENGTH, example: 'Công ty TNHH Giấy An Phát' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_NAME_MAX_LENGTH)
  name!: string;

  @OptionalTextField(PARTNER_SHORT_NAME_MAX_LENGTH)
  shortName?: string | null;

  @ApiPropertyOptional({ enum: EPartnerKind, default: EPartnerKind.Organization })
  @OptionalNotNull()
  @IsEnum(EPartnerKind)
  kind?: EPartnerKind;

  @ApiPropertyOptional({ default: false })
  @OptionalNotNull()
  @IsBoolean()
  isCustomer?: boolean;

  @ApiPropertyOptional({ default: false })
  @OptionalNotNull()
  @IsBoolean()
  isSupplier?: boolean;

  @ApiPropertyOptional({
    default: false,
    description: 'A foreign partner: the tax code is optional and of any form (QT-04).',
  })
  @OptionalNotNull()
  @IsBoolean()
  isForeign?: boolean;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: PARTNER_TAX_CODE_MAX_LENGTH,
    example: '0101234567',
    description:
      'Trimmed and turned to upper case. QT-04: required for an organization in Vietnam; 10 ' +
      'digits, or 10-3 for a branch; 10 or 12 digits for an individual; any form when foreign. ' +
      'Not unique: a second partner with the same tax code is a likely duplicate.',
  })
  @Transform(toTaxCodeOrNull)
  @IsOptional()
  @IsString()
  @MaxLength(PARTNER_TAX_CODE_MAX_LENGTH)
  taxCode?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: PARTNER_IDENTITY_NO_MAX_LENGTH,
    pattern: PARTNER_IDENTITY_NO_PATTERN.source,
    example: '001085012345',
    description:
      'Số giấy tờ: spaces left out, upper case. Kept for an individual only: an organization ' +
      'keeps none.',
  })
  @Transform(toIdentityNoOrNull)
  @IsOptional()
  @IsString()
  @MaxLength(PARTNER_IDENTITY_NO_MAX_LENGTH)
  @Matches(PARTNER_IDENTITY_NO_PATTERN, { message: '$property may hold only letters and digits' })
  identityNo?: string | null;

  @OptionalTextField(PARTNER_ADDRESS_MAX_LENGTH)
  address?: string | null;

  @OptionalTextField(PARTNER_PHONE_MAX_LENGTH)
  phone?: string | null;

  @EmailField({ optional: true, maxLength: PARTNER_EMAIL_MAX_LENGTH })
  email?: string | null;

  @OptionalTextField(PARTNER_CONTACT_NAME_MAX_LENGTH)
  contactName?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 0,
    maximum: PARTNER_CREDIT_DAYS_MAX,
    description:
      'Days the partner may owe us (account 131), unless a company sets its own term. Null is none.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(PARTNER_CREDIT_DAYS_MAX)
  receivableCreditDays?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 0,
    maximum: PARTNER_CREDIT_DAYS_MAX,
    description:
      'Days we may owe the partner (account 331), unless a company sets its own term. Null is none.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(PARTNER_CREDIT_DAYS_MAX)
  payableCreditDays?: number | null;

  @OptionalTextField(PARTNER_NOTE_MAX_LENGTH)
  note?: string | null;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    maxItems: PARTNER_GROUPS_MAX,
    description: 'Active groups only. On an update, the list replaces the groups.',
  })
  @OptionalNotNull()
  @IsArray()
  @ArrayMaxSize(PARTNER_GROUPS_MAX)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  groupIds?: string[];

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Set when the partner is one of our companies: an active one (QT-06). Several partners ' +
      'may stand for one company until they are merged.',
  })
  @IsOptional()
  @IsUUID('all')
  internalCompanyId?: string | null;

  @ApiPropertyOptional({
    enum: [EPartnerSource.Manual, EPartnerSource.QuickCreate],
    description: '`QUICK_CREATE`: "Tạo nhanh" on a voucher (UC 4.4). Left out: the partner form.',
  })
  @IsOptional()
  @IsIn([EPartnerSource.Manual, EPartnerSource.QuickCreate])
  source?: TPartnerFormSource;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    maxItems: PARTNER_DUPLICATE_SUGGESTIONS_MAX,
    description:
      '"Không phải, thêm đối tác mới" (QT-22 e, f): the partners that ' +
      'POST /partners/duplicate-suggestions offered and that this one is not. ' +
      'An accountant of the working company remembers each pair; ' +
      'anyone else leaves a merge suggestion waiting for each.',
  })
  @OptionalNotNull()
  @IsArray()
  @ArrayMaxSize(PARTNER_DUPLICATE_SUGGESTIONS_MAX)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  notDuplicateOfIds?: string[];
}
