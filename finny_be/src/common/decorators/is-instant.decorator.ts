import { isISO8601, ValidateBy } from 'class-validator';

/** A day, a time of the day and its offset. */
const INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * An instant in ISO 8601, such as the `updatedAt` of a row as it was read. `IsISO8601` alone also
 * takes a week ("2026-W52-1") or a day of the year, which `new Date` makes an invalid date of.
 */
export const IsInstant = (): PropertyDecorator =>
  ValidateBy({
    name: 'isInstant',
    validator: {
      validate: (value: unknown): boolean =>
        typeof value === 'string' &&
        INSTANT_PATTERN.test(value) &&
        isISO8601(value, { strict: true }) &&
        !Number.isNaN(Date.parse(value)),
      defaultMessage: (): string => '$property must be an instant in ISO 8601',
    },
  });
