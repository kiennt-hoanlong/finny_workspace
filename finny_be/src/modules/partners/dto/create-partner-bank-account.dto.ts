import {
  ICreatePartnerBankAccountInput,
  normalizeBankAccountNo,
  PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_BANK_BRANCH_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimText } from '../../../common/dto/transforms';
import { OptionalTextField } from './partner-fields';

export class CreatePartnerBankAccountDto implements ICreatePartnerBankAccountInput {
  @ApiProperty({ format: 'uuid', description: 'A bank of `GET /banks`.' })
  @IsUUID()
  bankId!: string;

  @ApiProperty({
    pattern: PARTNER_BANK_ACCOUNT_NO_PATTERN.source,
    example: '0011004567890',
    description: 'Its spaces are dropped before it is checked and stored: 6 to 20 digits remain.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeBankAccountNo(value) : value,
  )
  @IsString()
  @Matches(PARTNER_BANK_ACCOUNT_NO_PATTERN, { message: '$property must be 6 to 20 digits' })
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
