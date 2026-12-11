import { normalizePersonalNumber } from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsISO8601, IsOptional, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
import { trimTextOrNull } from '../../../common/dto/transforms';

/** A calendar day, `YYYY-MM-DD`, or `null` for none. */
export const NullableDayField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: String, format: 'date', nullable: true, description }),
    ValidateIf((_object: object, value: unknown) => value !== null),
    Matches(/^\d{4}-\d{2}-\d{2}$/),
    IsISO8601({ strict: true }),
  );

/** Spaces and dashes go (story question 7); a blank number is `null`. */
const readPersonalNumber = ({ value }: { value: unknown }): unknown => {
  const trimmed = trimTextOrNull({ value });
  return typeof trimmed === 'string' ? normalizePersonalNumber(trimmed) || null : trimmed;
};

/**
 * A personal number: digits only once spaces and dashes are dropped, its format answered by the
 * service (5g) with the other fields. `null` or blank is "none"; left out of an edit, the stored
 * number stays.
 */
export const PersonalNumberField = (): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: String, nullable: true, required: false, maxLength: 20 }),
    IsOptional(),
    Transform(readPersonalNumber),
    ValidateIf((_object: object, value: unknown) => value !== null),
    IsString(),
    MaxLength(20),
  );
