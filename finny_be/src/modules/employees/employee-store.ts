import { EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PiiHashService } from '../../common/crypto/pii-hash.service';
import { IVersionedRecord } from '../access-control/record-versions.service';
import { IAuditEntry } from '../audit-log/audit-log.service';

/** An employee record as its audit lines keep it: technical names, personal numbers in clear. */
export type TEmployeeValues = Record<string, string | null>;

export const composeEmployeeEntry = (
  action: EAuditAction,
  id: string,
  companyId: string,
  values: { before?: TEmployeeValues; after?: TEmployeeValues },
): IAuditEntry => ({
  action,
  objectType: EAuditObjectType.Employee,
  module: EAuditModule.Fin01Hr,
  objectId: id,
  companyId,
  before: values.before ? { ...values.before } : null,
  after: values.after ? { ...values.after } : null,
});

/** A record as a refusal names it: "Hồ sơ nhân viên NV012" (FIN-01 mục 7.2 điểm 3). */
export const composeEmployeeRecord = ({
  id,
  companyId,
  code,
  updatedAt,
}: {
  id: string;
  companyId: string;
  code: string;
  updatedAt: Date;
}): IVersionedRecord => ({
  objectType: EAuditObjectType.Employee,
  objectId: id,
  companyId,
  // The erasing of its numbers ten years on (QT-21b) changes it too.
  actions: [EAuditAction.Update, EAuditAction.Create, EAuditAction.RetentionPurge],
  names: [code],
  updatedAt,
});

/** The three identity numbers a form writes. */
export const IDENTITY_FIELDS = ['citizenId', 'personalTaxCode', 'socialInsuranceNo'] as const;

export type TIdentityField = (typeof IDENTITY_FIELDS)[number];

/** A personal number as stored: its ciphertext and the hash that finds an equal one. */
export const storeIdentityNumber = (
  field: TIdentityField,
  value: string | null,
  cipher: PiiCipherService,
  hasher: PiiHashService,
): Record<string, string | null> => ({
  [field]: value === null ? null : cipher.encrypt(value),
  [`${field}Hash`]: hasher.hashOrNull(value),
});

/** Those of the three numbers in `fields`, each as `storeIdentityNumber`; one left out is none. */
export const storeIdentityNumbers = (
  fields: readonly TIdentityField[],
  values: Readonly<Partial<Record<TIdentityField, string | null>>>,
  cipher: PiiCipherService,
  hasher: PiiHashService,
): Record<string, string | null> =>
  Object.assign(
    {},
    ...fields.map((field) => storeIdentityNumber(field, values[field] ?? null, cipher, hasher)),
  ) as Record<string, string | null>;

/** `YYYY-MM-DD` as a `DATE` column takes it. */
export const toDateColumn = (day: string | null): Date | null =>
  day === null ? null : new Date(`${day}T00:00:00.000Z`);
