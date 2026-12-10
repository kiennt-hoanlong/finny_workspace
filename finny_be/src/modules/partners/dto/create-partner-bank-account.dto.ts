import {
  ICreatePartnerBankAccountInput,
  IPartnerForeignBank,
  normalizeBankAccountNo,
  normalizeSwiftCode,
  PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_BANK_BRANCH_MAX_LENGTH,
  PARTNER_FOREIGN_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_FOREIGN_BANK_NAME_MAX_LENGTH,
  SWIFT_CODE_PATTERN,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateBy,
  ValidateNested,
  ValidationArguments,
} from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimText } from '../../../common/dto/transforms';
import { OptionalTextField } from './partner-fields';

const toNormalized =
  (normalize: (value: string) => string) =>
  ({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? normalize(value) : value;

export class PartnerForeignBankDto implements IPartnerForeignBank {
  @ApiProperty({ maxLength: PARTNER_FOREIGN_BANK_NAME_MAX_LENGTH, example: 'Deutsche Bank' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_FOREIGN_BANK_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({
    pattern: SWIFT_CODE_PATTERN.source,
    example: 'DEUTDEFF',
    description: 'Its spaces are dropped and its letters made upper case before it is checked.',
  })
  @Transform(toNormalized(normalizeSwiftCode))
  @IsString()
  @Matches(SWIFT_CODE_PATTERN, { message: '$property must be 8 or 11 letters and digits' })
  swiftCode!: string;
}

/** A body that names a foreign bank is for "Ngân hàng nước ngoài" (QT-27.1 d). */
const namesForeignBank = ({ object }: ValidationArguments): boolean =>
  (object as { foreignBank?: unknown }).foreignBank != null;

/**
 * QT-27.1 b and d: 6 to 20 digits at a bank of the catalogue; letters and digits, at most 34, at
 * "Ngân hàng nước ngoài". The service checks that the bank is the one the body says it is.
 */
const IsPartnerBankAccountNo = (): PropertyDecorator =>
  ValidateBy({
    name: 'isPartnerBankAccountNo',
    validator: {
      validate: (value: unknown, args?: ValidationArguments): boolean =>
        typeof value === 'string' &&
        (args !== undefined && namesForeignBank(args)
          ? PARTNER_FOREIGN_BANK_ACCOUNT_NO_PATTERN
          : PARTNER_BANK_ACCOUNT_NO_PATTERN
        ).test(value),
      defaultMessage: (args?: ValidationArguments): string =>
        args !== undefined && namesForeignBank(args)
          ? '$property must be at most 34 letters and digits'
          : '$property must be 6 to 20 digits',
    },
  });

export class CreatePartnerBankAccountDto implements ICreatePartnerBankAccountInput {
  @ApiProperty({ format: 'uuid', description: 'A bank of `GET /banks`.' })
  @IsUUID()
  bankId!: string;

  @ApiPropertyOptional({
    type: PartnerForeignBankDto,
    nullable: true,
    description:
      'Required at "Ngân hàng nước ngoài" (`FOREIGN`), for a partner marked foreign only; left out at any other bank.',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => PartnerForeignBankDto)
  foreignBank?: PartnerForeignBankDto | null;

  @ApiProperty({
    pattern: PARTNER_BANK_ACCOUNT_NO_PATTERN.source,
    example: '0011004567890',
    description:
      'Its spaces are dropped and its letters made upper case before it is checked and stored: 6 to 20 digits remain, or at most 34 letters and digits at "Ngân hàng nước ngoài".',
  })
  @Transform(toNormalized(normalizeBankAccountNo))
  @IsString()
  @IsPartnerBankAccountNo()
  accountNo!: string;

  @ApiProperty({ maxLength: PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH, example: 'CONG TY AN PHAT' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH)
  accountHolder!: string;

  @OptionalTextField(PARTNER_BANK_BRANCH_MAX_LENGTH)
  branch?: string | null;

  @ApiPropertyOptional({
    default: false,
    description: 'Takes the default from the account that had it.',
  })
  @OptionalNotNull()
  @IsBoolean()
  isDefault?: boolean;
}
