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

const maskText = (text: string): string => maskPersonalNumber(text) ?? '';

/** The numbers of a text the writer stored: one number, or the JSON text of a list of them. */
const readNumbers = (plain: string): string[] => {
  if (!plain.startsWith('[')) {
    return [plain];
  }
  try {
    const parsed: unknown = JSON.parse(plain);
    return Array.isArray(parsed) ? parsed.map(String) : [plain];
  } catch {
    return [plain];
  }
};

const showMasked = (value: unknown, decrypt: TDecrypt): TAuditValue => {
  if (typeof value === 'string') {
    return readNumbers(readStored(value, decrypt)).map(maskText).join(', ');
  }
  if (typeof value === 'number') {
    return maskText(String(value));
  }
  if (Array.isArray(value)) {
    return value.map((item) => showMasked(item, decrypt) ?? '').join(', ');
  }
  return null;
};

const isMaskedKey = (key: unknown): boolean =>
  typeof key === 'string' && MASKED_KEYS.has(key.toLowerCase());

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * A nested value with its numbers masked wherever they are named: under a key of their own, or as
 * the `before` and `after` of a change whose `field` names them (a request to the CEO).
 */
const maskNested = (value: unknown, decrypt: TDecrypt): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => maskNested(item, decrypt));
  }
  if (!isRecord(value)) {
    return value;
  }
  const namesNumber = isMaskedKey(value.field);
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      isMaskedKey(key) || (namesNumber && (key === 'before' || key === 'after'))
        ? showMasked(item, decrypt)
        : maskNested(item, decrypt),
    ]),
  );
};

/** A stored value as the comparison table shows it; the full number of a person never leaves here. */
export const showAuditValue = (key: string, value: unknown, decrypt: TDecrypt): TAuditValue => {
  if (value === null || value === undefined) {
    return null;
  }
  if (isMaskedKey(key)) {
    return showMasked(value, decrypt);
  }
  if (isScalar(value)) {
    return value;
  }
  if (Array.isArray(value) && value.every(isScalar)) {
    return value.join(', ');
  }
  return JSON.stringify(maskNested(value, decrypt));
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
