import {
  IAuditValueRow,
  maskPersonalNumber,
  PERSONAL_DATA_FIELDS,
  TAuditValue,
} from '@finny/shared';

/**
 * The fields shown by their last four characters whoever looks (FIN-21 QT-11 c, d): the personal
 * numbers of an employee and of a partner who is a person, and the account number of a cash
 * source. Masking a number that is stored masked leaves it as it is.
 */
const MASKED_KEYS: ReadonlySet<string> = new Set(
  [...PERSONAL_DATA_FIELDS, 'accountNumber'].map((key) => key.toLowerCase()),
);

type TDecrypt = (stored: string) => string;

/** A number stored encrypted (DEC-002) in clear; one stored masked or in clear as it is. */
const readStored = (stored: string, decrypt: TDecrypt): string => {
  try {
    return decrypt(stored);
  } catch {
    return stored;
  }
};

const isScalar = (value: unknown): value is string | number | boolean =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';

const showMasked = (value: unknown, decrypt: TDecrypt): TAuditValue => {
  if (typeof value === 'string') {
    return maskPersonalNumber(readStored(value, decrypt));
  }
  if (Array.isArray(value)) {
    return value.map((item) => showMasked(item, decrypt) ?? '').join(', ');
  }
  return null;
};

/** A stored value as the comparison table shows it; the full number of a person never leaves here. */
export const showAuditValue = (key: string, value: unknown, decrypt: TDecrypt): TAuditValue => {
  if (value === null || value === undefined) {
    return null;
  }
  if (MASKED_KEYS.has(key.toLowerCase())) {
    return showMasked(value, decrypt);
  }
  if (isScalar(value)) {
    return value;
  }
  if (Array.isArray(value) && value.every(isScalar)) {
    return value.join(', ');
  }
  return JSON.stringify(value);
};

type TStoredValues = Record<string, unknown> | null;

/**
 * The comparison table of a line (UC-02 step 5): one row a field, in the order the line stores
 * them, the fields whose stored value differs marked. A line "Thêm" has no value before and a line
 * "Xóa" none after (A2); a line with neither has no table.
 */
export const composeAuditValueRows = (
  before: TStoredValues,
  after: TStoredValues,
  decrypt: TDecrypt,
): IAuditValueRow[] | null => {
  if (!before && !after) {
    return null;
  }
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  return keys.map((key) => ({
    key,
    before: showAuditValue(key, before?.[key], decrypt),
    after: showAuditValue(key, after?.[key], decrypt),
    isChanged: JSON.stringify(before?.[key] ?? null) !== JSON.stringify(after?.[key] ?? null),
  }));
};
