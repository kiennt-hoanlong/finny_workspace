/**
 * Functions for `@Transform` in DTOs: they put what a client sends in its stored form before it is
 * validated. A value of the wrong type is passed on untouched, for the validators to refuse.
 */

/** Surrounding spaces removed. */
export const trimText = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Like `trimText`, and a blank text becomes `null`: "no value". */
export const trimTextOrNull = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

/** A key of a query string that may be given more than once: a list, even of one. */
export const toList = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? [value] : value;

/** A flag in a query string: `true` and `false` become booleans. */
export const parseBooleanFlag = ({ value }: { value: unknown }): unknown => {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return value;
};
