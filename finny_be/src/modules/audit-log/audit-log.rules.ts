import { createHash } from 'node:crypto';
import {
  EAuditAction,
  EAuditObjectType,
  EAuditSource,
  maskPersonalNumber,
  PERSONAL_DATA_FIELDS,
} from '@finny/shared';

export type TJsonValue =
  string | number | boolean | null | TJsonValue[] | { [key: string]: TJsonValue };

export interface IJsonObject {
  [key: string]: TJsonValue;
}

/** Everything of a line that its hash covers: all of it but the hash itself. */
export interface IAuditLineContent {
  seq: number;
  occurredAt: Date;
  companyId: string | null;
  relatedCompanyIds: string[];
  actorId: string | null;
  runBy: string | null;
  action: EAuditAction;
  module: string | null;
  objectType: EAuditObjectType;
  objectId: string | null;
  before: IJsonObject | null;
  after: IJsonObject | null;
  ip: string | null;
  userAgent: string | null;
  traceId: string | null;
  source: EAuditSource;
}

export interface IAuditLine extends IAuditLineContent {
  hash: string;
}

export interface IAuditValues {
  before: IJsonObject | null;
  after: IJsonObject | null;
}

/** Actions that only describe what came out of them: there is no state before. */
const AFTER_ONLY: ReadonlySet<EAuditAction> = new Set([
  EAuditAction.Create,
  EAuditAction.Export,
  EAuditAction.Print,
  EAuditAction.RetentionPurge,
  EAuditAction.Reveal,
  EAuditAction.Rejected,
  EAuditAction.BackupRestore,
  EAuditAction.TempLock,
  EAuditAction.JobFailed,
  EAuditAction.LedgerMismatch,
]);

/** A login and a logout are about no record: there is nothing before and nothing after. */
export const isSessionAction = (action: EAuditAction): boolean =>
  action === EAuditAction.Login || action === EAuditAction.Logout;

/**
 * Which of the two values a line keeps (FIN-21 QT-05 and table 4.1b), whatever the caller passed:
 * a creation has no before, a deletion has no after, a login and a logout have neither.
 */
export const shapeAuditValues = (
  action: EAuditAction,
  before: IJsonObject | null | undefined,
  after: IJsonObject | null | undefined,
): IAuditValues => {
  if (isSessionAction(action)) {
    return { before: null, after: null };
  }
  return {
    before: AFTER_ONLY.has(action) ? null : (before ?? null),
    after: action === EAuditAction.Delete ? null : (after ?? null),
  };
};

/**
 * Fields whose value is a password, a session token or the credential of a connection: they never
 * reach the log (FIN-21 QT-34). Exact names, compared without case: a field that is only about a
 * password, such as `mustChangePassword`, is kept. Add the name here when a new secret is stored.
 */
const SECRET_FIELDS: ReadonlySet<string> = new Set(
  [
    'password',
    'passwordHash',
    'passwordConfirmation',
    'currentPassword',
    'oldPassword',
    'newPassword',
    'confirmPassword',
    'tempPassword',
    'temporaryPassword',
    'token',
    'tokenHash',
    'accessToken',
    'refreshToken',
    'refreshTokenHash',
    'resetToken',
    'sessionToken',
    'idToken',
    'secret',
    'secretKey',
    'accessKey',
    'clientSecret',
    'apiSecret',
    'apiKey',
    'privateKey',
    'credential',
    'credentials',
    'authorization',
    'cookie',
    'otp',
    'otpHash',
    'registrationOtp',
  ].map((field) => field.toLowerCase()),
);
const PERSONAL_DATA: ReadonlySet<string> = new Set(
  PERSONAL_DATA_FIELDS.map((field) => field.toLowerCase()),
);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const prepareValue = (value: unknown, encrypt: (plain: string) => string): TJsonValue => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : String(value);
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => prepareValue(item, encrypt));
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (isRecord(value)) {
    if (Object.getPrototypeOf(value) === Object.prototype) {
      return prepareObject(value, encrypt);
    }
    // A class instance, such as a Decimal, says through `toJSON` how it is written.
    const text = JSON.stringify(value) as string | undefined;
    if (text === undefined) {
      return null;
    }
    const written: unknown = JSON.parse(text);
    return isRecord(written) ? prepareObject(written, encrypt) : prepareValue(written, encrypt);
  }
  return null;
};

/** What gets encrypted for a personal data field: its text, or its JSON when it is not text. */
const toPlainText = (value: TJsonValue): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : JSON.stringify(value);

/**
 * A change told as a row: `{ field: 'accountNumber', before, after }`, the way a request to the
 * CEO lists what it would change. The number is then under `before` and `after`, not under its
 * own name.
 */
const CHANGE_VALUES: ReadonlySet<string> = new Set(['before', 'after']);
const isPersonalChange = (values: Record<string, unknown>): boolean =>
  typeof values.field === 'string' && PERSONAL_DATA.has(values.field.toLowerCase());

const prepareObject = (
  values: Record<string, unknown>,
  encrypt: (plain: string) => string,
): IJsonObject => {
  // No prototype: a field named `__proto__` is then stored like any other.
  const prepared = Object.create(null) as IJsonObject;
  const isChange = isPersonalChange(values);
  for (const [field, value] of Object.entries(values)) {
    if (value === undefined || SECRET_FIELDS.has(field.toLowerCase())) {
      continue;
    }
    const isPersonal =
      PERSONAL_DATA.has(field.toLowerCase()) || (isChange && CHANGE_VALUES.has(field));
    prepared[field] =
      isPersonal && value !== null
        ? encrypt(toPlainText(prepareValue(value, encrypt)))
        : prepareValue(value, encrypt);
  }
  return prepared;
};

/**
 * The before or after value as it is stored: plain JSON under the technical field names, without
 * secrets, and with personal data (FIN-01 QT-21a) encrypted. The log keeps the full value so a
 * change can be traced; showing only the last four characters is the job of what displays it.
 */
export const prepareAuditValues = (
  values: Record<string, unknown> | null | undefined,
  encrypt: (plain: string) => string,
): IJsonObject | null => (values ? prepareObject(values, encrypt) : null);

/** What reads a stored personal number back: `PiiCipherService`, or a stand-in in a test. */
export interface IStoredNumberReader {
  /** Whether the value has the stored form of an encrypted one. */
  isEncrypted(stored: string): boolean;
  /** Throws when the value was changed or belongs to another key. */
  decrypt(stored: string): string;
}

const maskText = (plain: string): string | string[] => {
  if (plain.startsWith('[')) {
    try {
      const list: unknown = JSON.parse(plain);
      if (Array.isArray(list)) {
        return list.map((item) => maskPersonalNumber(String(item)));
      }
    } catch {
      // Not a list after all: it is masked as the text it is.
    }
  }
  return maskPersonalNumber(plain);
};

/**
 * A personal number of a line as anyone may read it: its last four characters (FIN-21 "Số bị
 * che"). Lines written before a field was encrypted hold the number as typed and are masked the
 * same way. A value that no longer decrypts gives nothing rather than a wrong number.
 */
export const maskStoredNumber = (
  stored: unknown,
  reader: IStoredNumberReader,
): string | string[] | null => {
  if (Array.isArray(stored)) {
    return stored.flatMap((item) => maskStoredNumber(item, reader) ?? []);
  }
  if (typeof stored === 'number') {
    return maskPersonalNumber(String(stored));
  }
  if (typeof stored !== 'string') {
    return null;
  }
  if (!reader.isEncrypted(stored)) {
    return maskText(stored);
  }
  try {
    return maskText(reader.decrypt(stored));
  } catch {
    return null;
  }
};

const maskValue = (value: unknown, reader: IStoredNumberReader): TJsonValue => {
  if (Array.isArray(value)) {
    return value.map((item) => maskValue(item, reader));
  }
  if (isRecord(value)) {
    return maskObject(value, reader);
  }
  return value as TJsonValue;
};

const maskObject = (values: Record<string, unknown>, reader: IStoredNumberReader): IJsonObject => {
  const masked = Object.create(null) as IJsonObject;
  const isChange = isPersonalChange(values);
  for (const [field, value] of Object.entries(values)) {
    const isPersonal =
      PERSONAL_DATA.has(field.toLowerCase()) || (isChange && CHANGE_VALUES.has(field));
    masked[field] = isPersonal ? maskStoredNumber(value, reader) : maskValue(value, reader);
  }
  return masked;
};

/**
 * The before or after value of a line as a screen, a history or an export file may show it: every
 * personal number, at any depth, by its last four characters. There is no way to ask for the full
 * number here, whoever reads (FIN-21 "Số bị che"): it stays on the record itself.
 */
export const maskAuditValues = (
  values: unknown,
  reader: IStoredNumberReader,
): IJsonObject | null => (isRecord(values) ? maskObject(values, reader) : null);

/** JSON with object keys in a fixed order: the database does not keep the order it was given. */
const toCanonicalJson = (value: TJsonValue): string => {
  if (Array.isArray(value)) {
    return `[${value.map(toCanonicalJson).join(',')}]`;
  }
  if (typeof value === 'object' && value !== null) {
    const fields = Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${toCanonicalJson(value[key] ?? null)}`);
    return `{${fields.join(',')}}`;
  }
  return JSON.stringify(value);
};

/**
 * The hash that chains a line to the one before it (FIN-21 QT-33): changing or removing a line
 * breaks the hash of every line after it. It covers the stored form, encrypted fields included, so
 * the chain can be checked without the encryption key.
 */
export const computeAuditHash = (line: IAuditLineContent, previousHash: string): string =>
  createHash('sha256')
    .update(previousHash)
    .update('\n')
    .update(
      toCanonicalJson({
        seq: line.seq,
        occurredAt: line.occurredAt.toISOString(),
        companyId: line.companyId,
        relatedCompanyIds: line.relatedCompanyIds,
        actorId: line.actorId,
        runBy: line.runBy,
        action: line.action,
        module: line.module,
        objectType: line.objectType,
        objectId: line.objectId,
        before: line.before,
        after: line.after,
        ip: line.ip,
        userAgent: line.userAgent,
        traceId: line.traceId,
        source: line.source,
      }),
    )
    .digest('hex');

/**
 * Recomputes a chain of lines given in `seq` order. `previousHash` is the hash of the line just
 * before the first one ('' at the very start). Answers the `seq` of the first line that does not
 * fit — changed, or following a removed line — or `null` when the chain holds.
 */
export const findBrokenAuditLine = (lines: IAuditLine[], previousHash: string): number | null => {
  let expectedHash = previousHash;
  let previousSeq: number | null = null;
  for (const line of lines) {
    const isNextInOrder = previousSeq === null || line.seq === previousSeq + 1;
    if (!isNextInOrder || computeAuditHash(line, expectedHash) !== line.hash) {
      return line.seq;
    }
    expectedHash = line.hash;
    previousSeq = line.seq;
  }
  return null;
};
