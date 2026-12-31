import { EApiErrorCode, EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import {
  isLockTimeout,
  isTransactionTimeout,
  uniqueViolationFields,
} from '../../database/prisma-errors';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { ledgerBusy } from '../journal/ledger-write.service';
import { IVoucherTypeRefusal } from './voucher-type.rules';

/** Refusals that depend on the input alone; the others depend on what is stored. */
const INPUT_REFUSALS: ReadonlySet<EApiErrorCode> = new Set([
  EApiErrorCode.VoucherTypeNameRequired,
  EApiErrorCode.VoucherTypeRetentionRequired,
  EApiErrorCode.VoucherTypeRetentionTooShort,
  EApiErrorCode.VoucherTypeNumberingInvalid,
]);

export const voucherTypeRefusal = ({ code, mentions }: IVoucherTypeRefusal): AppException =>
  new AppException(
    INPUT_REFUSALS.has(code) ? HttpStatus.BAD_REQUEST : HttpStatus.CONFLICT,
    code,
    `Voucher type refused: ${code}`,
    { mentions },
  );

export const voucherTypeConflict = (code: EApiErrorCode, mentions: string[] = []): AppException =>
  voucherTypeRefusal({ code, mentions });

/**
 * The unique indexes on the code: as typed, and ignoring case and spaces (QT-43 a). Prisma names an
 * expression index by the expression Postgres reports, so both the names and the targets are here.
 */
const CODE_TARGETS: ReadonlySet<string> = new Set([
  'code',
  'voucher_types_code_key',
  'voucher_types_code_ci_key',
  'upper(btrim(code::text))',
]);

/** "Busy" when the type stayed held by a posting too long; any other error as it is. */
export const toLockError = (error: unknown): unknown =>
  isLockTimeout(error) || isTransactionTimeout(error) ? ledgerBusy() : error;

/**
 * What a failed create or edit answers: 3a when an index on the code refused it (two saves at
 * once) naming that code, "busy" when the type stayed held by a posting too long. Any other error as it is.
 */
export const toVoucherTypeWriteError = (error: unknown, code: string): unknown => {
  if (uniqueViolationFields(error).some((field) => CODE_TARGETS.has(field))) {
    return voucherTypeConflict(EApiErrorCode.VoucherTypeCodeTaken, [code.trim()]);
  }
  return toLockError(error);
};

/** A line of the audit log about a voucher type, shared by every company. */
export const composeVoucherTypeEntry = (
  action: EAuditAction,
  id: string,
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.VoucherType,
  objectId: id,
  companyId: null,
  before: before && { ...before },
  after: after && { ...after },
});

/** A line about an attachment rule: of its company, or shared. */
export const composeAttachmentRuleEntry = (
  action: EAuditAction,
  rule: { id: string; companyId: string | null },
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.VoucherAttachmentRule,
  objectId: rule.id,
  companyId: rule.companyId,
  before: before && { ...before },
  after: after && { ...after },
});
