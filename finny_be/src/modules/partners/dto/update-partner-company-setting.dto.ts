import {
  PARTNER_CREDIT_DAYS_MAX,
  PARTNER_CREDIT_LIMIT_PATTERN,
  PARTNER_PAYABLE_ACCOUNT_PATTERN,
  PARTNER_RECEIVABLE_ACCOUNT_PATTERN,
  TUpdatePartnerCompanySettingInput,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimTextOrNull } from '../../../common/dto/transforms';

/**
 * UC 4.7, Bảng 4.7: what a company sets for a partner. A field left out, blank or `null` takes the
 * default (QT-09, QT-10); every field `null` brings the company back to the defaults.
 */
export class UpdatePartnerCompanySettingDto implements TUpdatePartnerCompanySettingInput {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '1311',
    description: '131 or an account under it (UC 4.7 3a). Empty: 131.',
  })
  @Transform(trimTextOrNull)
  @IsOptional()
  @IsString()
  @Matches(PARTNER_RECEIVABLE_ACCOUNT_PATTERN, {
    message: '$property must be 131 or an account under it',
  })
  receivableAccountCode?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '3311',
    description: '331 or an account under it (UC 4.7 3b). Empty: 331.',
  })
  @Transform(trimTextOrNull)
  @IsOptional()
  @IsString()
  @Matches(PARTNER_PAYABLE_ACCOUNT_PATTERN, {
    message: '$property must be 331 or an account under it',
  })
  payableAccountCode?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '500000000',
    description: 'Whole đồng, 0 or more, at most 15 digits (UC 4.7 3c, 3e). Empty: no limit.',
  })
  @Transform(trimTextOrNull)
  @IsOptional()
  @IsString()
  @Matches(PARTNER_CREDIT_LIMIT_PATTERN, {
    message: '$property must be a whole amount of 0 or more with at most 15 digits',
  })
  creditLimit?: string | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 0,
    maximum: PARTNER_CREDIT_DAYS_MAX,
    description: "Empty: the partner's default (QT-09).",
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
    description: "Empty: the partner's default (QT-09).",
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(PARTNER_CREDIT_DAYS_MAX)
  payableCreditDays?: number | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    format: 'date-time',
    description:
      'The updatedAt of the row the page read, null when the company had saved nothing. ' +
      'Someone else saved it since: 409 RECORD_CHANGED; the caller did: 409 ' +
      'RECORD_CHANGED_BY_YOU, but their own save sent again is answered as saved. Left out: no ' +
      'check.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  expectedUpdatedAt?: string | null;

  @ApiPropertyOptional({ description: 'Sent again after the 3d warning was answered "Vẫn lưu"' })
  @OptionalNotNull()
  @IsBoolean()
  acknowledgeOldBalances?: boolean;
}
