import { normalizeEmail } from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';

/**
 * An email address in a request body, normalised before it is validated. Every DTO that takes
 * an email uses this, so services always receive the stored form and never normalise again.
 */
export const EmailField = (): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ example: 'user@example.com', format: 'email' }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? normalizeEmail(value) : value,
    ),
    IsEmail(),
  );
