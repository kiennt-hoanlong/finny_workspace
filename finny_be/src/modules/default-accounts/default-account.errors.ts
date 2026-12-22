import { EApiErrorCode, EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IDefaultAccountConflict } from './default-account.rules';

export const defaultAccountRefusal = ({ code, mentions }: IDefaultAccountConflict): AppException =>
  new AppException(
    code === EApiErrorCode.DefaultAccountFieldRequired
      ? HttpStatus.BAD_REQUEST
      : HttpStatus.CONFLICT,
    code,
    `Default account refused: ${code}`,
    { mentions },
  );

/** The unique index on the scope of a row (QT-50 a), by name or by its columns. */
const SCOPE_TARGETS: ReadonlySet<string> = new Set([
  'default_accounts_scope_key',
  'companyId',
  'voucherTypeId',
  'transactionKind',
  'lineRole',
]);

/** 3a when the index on the scope refused the save (two saves at once, E16); else the error. */
export const toDefaultAccountWriteError = (error: unknown): unknown =>
  uniqueViolationFields(error).some((field) => SCOPE_TARGETS.has(field))
    ? defaultAccountRefusal({ code: EApiErrorCode.DefaultAccountTaken, mentions: [] })
    : error;

/** A line of the log about a row: of its company, or shared. */
export const composeDefaultAccountEntry = (
  action: EAuditAction,
  id: string,
  companyId: string | null,
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.DefaultAccount,
  objectId: id,
  companyId,
  before: before && { ...before },
  after: after && { ...after },
});
