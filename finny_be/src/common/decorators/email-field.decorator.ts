import { normalizeEmail } from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, MaxLength } from 'class-validator';

interface IEmailFieldOptions {
  /** The address may be absent: left out, blank or `null` means "no address" (`null`). */
  optional?: boolean;
  /**
   * The longest address taken, in place of the limits `IsEmail` has of its own: 64 characters
   * before the "@" and 254 in all.
   */
  maxLength?: number;
}

/**
 * An email address in a request body, normalised before it is validated. Every DTO that takes
 * an email uses this, so services always receive the stored form and never normalise again.
 */
export const EmailField = ({
  optional = false,
  maxLength,
}: IEmailFieldOptions = {}): PropertyDecorator =>
  applyDecorators(
    optional
      ? ApiPropertyOptional({
          example: 'user@example.com',
          format: 'email',
          maxLength,
          type: String,
          nullable: true,
        })
      : ApiProperty({ example: 'user@example.com', format: 'email', maxLength }),
    Transform(({ value }: { value: unknown }) => {
      if (typeof value !== 'string') {
        return value;
      }
      const email = normalizeEmail(value);
      return optional && email === '' ? null : email;
    }),
    ...(optional ? [IsOptional()] : []),
    ...(maxLength === undefined
      ? [IsEmail()]
      : [IsEmail({ ignore_max_length: true }), MaxLength(maxLength)]),
  );
