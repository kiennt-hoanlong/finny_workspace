import { ValidateIf } from 'class-validator';

/**
 * A field the client may leave out, but not send as `null`: for columns that have no "none", where
 * `@IsOptional()` would let `null` through to the database.
 */
export const OptionalNotNull = (): PropertyDecorator =>
  ValidateIf((_object: object, value: unknown) => value !== undefined);
