import {
  EPartnerKind,
  ICreatePartnerInput,
  PARTNER_ADDRESS_MAX_LENGTH,
  PARTNER_CODE_MAX_LENGTH,
  PARTNER_CONTACT_NAME_MAX_LENGTH,
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_GROUPS_MAX,
  PARTNER_NAME_MAX_LENGTH,
  PARTNER_NOTE_MAX_LENGTH,
  PARTNER_PHONE_MAX_LENGTH,
  PARTNER_SHORT_NAME_MAX_LENGTH,
  PARTNER_TAX_CODE_MAX_LENGTH,
  PARTNER_TAX_CODE_PATTERN,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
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
import { CodeField, OptionalTextField, toTaxCodeOrNull } from './partner-fields';

export class CreatePartnerDto implements ICreatePartnerInput {
  @CodeField(PARTNER_CODE_MAX_LENGTH, 'NCC0001')
  code!: string;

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
    type: String,
    nullable: true,
    maxLength: PARTNER_TAX_CODE_MAX_LENGTH,
    pattern: PARTNER_TAX_CODE_PATTERN.source,
    example: '0101234567',
    description: 'Not unique: a second partner with the same tax code is a likely duplicate.',
  })
  @Transform(toTaxCodeOrNull)
  @IsOptional()
  @IsString()
  @MaxLength(PARTNER_TAX_CODE_MAX_LENGTH)
  @Matches(PARTNER_TAX_CODE_PATTERN, {
    message: '$property may hold only digits, letters and "-"',
  })
  taxCode?: string | null;

  @OptionalTextField(PARTNER_ADDRESS_MAX_LENGTH)
  address?: string | null;

  @OptionalTextField(PARTNER_PHONE_MAX_LENGTH)
  phone?: string | null;

  @EmailField({ optional: true })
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
    description: 'Set when the partner is one of our companies. At most one partner per company.',
  })
  @IsOptional()
  @IsUUID('all')
  internalCompanyId?: string | null;
}
