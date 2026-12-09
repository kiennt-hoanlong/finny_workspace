import { normalizeEmail } from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional } from 'class-validator';

interface IEmailFieldOptions {
  /** The address may be absent: left out, blank or `null` means "no address" (`null`). */
  optional?: boolean;
}

/**
 * An email address in a request body, normalised before it is validated. Every DTO that takes
 * an email uses this, so services always receive the stored form and never normalise again.
 */
export const EmailField = ({ optional = false }: IEmailFieldOptions = {}): PropertyDecorator =>
  applyDecorators(
    optional
      ? ApiPropertyOptional({
          example: 'user@example.com',
          format: 'email',
          type: String,
          nullable: true,
        })
      : ApiProperty({ example: 'user@example.com', format: 'email' }),
    Transform(({ value }: { value: unknown }) => {
      if (typeof value !== 'string') {
        return value;
      }
      const email = normalizeEmail(value);
      return optional && email === '' ? null : email;
    }),
    ...(optional ? [IsOptional()] : []),
    IsEmail(),
  );
