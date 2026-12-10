import {
  normalizeIdentityNo,
  normalizePartnerCode,
  normalizeTaxCode,
  PARTNER_CODE_PATTERN,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { trimTextOrNull } from '../../../common/dto/transforms';

/** A text field that may be absent: left out, blank or `null` means "none" (`null`). */
export const OptionalTextField = (maxLength: number): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ type: String, nullable: true, maxLength }),
    Transform(trimTextOrNull),
    IsOptional(),
    IsString(),
    MaxLength(maxLength),
  );

/**
 * A partner or group code, put in its stored form before it is checked: trimmed and in upper
 * case, so `ncc0001` and `NCC0001` are one code (Q13 of the FIN-03 plan).
 */
export const CodeField = (maxLength: number, example: string): PropertyDecorator =>
  applyDecorators(
    ApiProperty({
      maxLength,
      pattern: PARTNER_CODE_PATTERN.source,
      example,
      description: 'Trimmed and turned to upper case before it is checked and stored.',
    }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? normalizePartnerCode(value) : value,
    ),
    IsString(),
    MaxLength(maxLength),
    Matches(PARTNER_CODE_PATTERN, {
      message:
        '$property may hold only letters, digits, ".", "-" and "_", and starts with a letter or a digit',
    }),
  );

/** Like `CodeField`, for a code that may be left out: left out, blank or `null` is `null`. */
export const OptionalCodeField = (maxLength: number, description: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({
      type: String,
      nullable: true,
      maxLength,
      pattern: PARTNER_CODE_PATTERN.source,
      example: 'NCC0001',
      description,
    }),
    Transform(({ value }: { value: unknown }) => {
      if (typeof value !== 'string') {
        return value;
      }
      const code = normalizePartnerCode(value);
      return code === '' ? null : code;
    }),
    IsOptional(),
    IsString(),
    MaxLength(maxLength),
    Matches(PARTNER_CODE_PATTERN, {
      message:
        '$property may hold only letters, digits, ".", "-" and "_", and starts with a letter or a digit',
    }),
  );

/** A tax code in its stored form, so one typed in lower case still finds its duplicate. */
export const toTaxCode = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? normalizeTaxCode(value) : value;

/** Like `toTaxCode`, and a blank one becomes `null`: "no tax code". */
export const toTaxCodeOrNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const taxCode = normalizeTaxCode(value);
  return taxCode === '' ? null : taxCode;
};

/** Số giấy tờ in its stored form (`normalizeIdentityNo`); a blank one becomes `null`. */
export const toIdentityNoOrNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const identityNo = normalizeIdentityNo(value);
  return identityNo === '' ? null : identityNo;
};
