import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength, ValidateIf } from 'class-validator';
import { trimText, trimTextOrNull } from './transforms';

/**
 * A required text whose limit the form words too (MSG-CHUNG-21): blank or too long, it passes here,
 * and the service answers both at the field with `findRequiredTextErrors` or `requireText`.
 */
export const ServiceCheckedTextField = (maxLength: number): PropertyDecorator =>
  applyDecorators(ApiProperty({ maxLength }), IsOptional(), Transform(trimText), IsString());

/**
 * A required text of a company or department form. Missing or blank passes here: the service
 * answers it as `FIELD_REQUIRED`, together with the other broken fields of the form.
 */
export const RequiredTextField = (maxLength: number): PropertyDecorator =>
  applyDecorators(ServiceCheckedTextField(maxLength), MaxLength(maxLength));

/** As `RequiredTextField`, of an edit: left out, the stored text stays; `null` is refused. */
export const OptionalTextField = (maxLength: number): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ maxLength, required: false }),
    ValidateIf((_object: object, value: unknown) => value !== undefined),
    Transform(trimText),
    IsString(),
    MaxLength(maxLength),
  );

/** A text the form may leave empty, whose limit it words too: too long, it passes here as well. */
export const ServiceCheckedNullableTextField = (maxLength?: number): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: String, nullable: true, ...(maxLength ? { maxLength } : {}) }),
    Transform(trimTextOrNull),
    ValidateIf((_object: object, value: unknown) => value !== null),
    IsString(),
  );

/** A text the form may leave empty: sent as `null`, and a blank one is stored as `null`. */
export const NullableTextField = (maxLength?: number): PropertyDecorator =>
  applyDecorators(
    ServiceCheckedNullableTextField(maxLength),
    ...(maxLength ? [MaxLength(maxLength)] : []),
  );

/** The id of a related record, or `null` for none. */
export const NullableIdField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: String, format: 'uuid', nullable: true, description }),
    ValidateIf((_object: object, value: unknown) => value !== null),
    IsUUID(),
  );
