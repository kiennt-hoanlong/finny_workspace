import { EApiErrorCode, EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IReportLineConflict } from './report-line-account.rules';

/** A refused change of the accounts of a report line, read by the frontend through its code. */
export const reportLineRefusal = ({ code, mentions }: IReportLineConflict): AppException =>
  new AppException(
    code === EApiErrorCode.ReportLineAccountFieldRequired
      ? HttpStatus.BAD_REQUEST
      : HttpStatus.CONFLICT,
    code,
    `Report line account refused: ${code}`,
    { mentions },
  );

/** The unique index on what a row reads (QT-25), by name or by its columns. */
const SOURCE_TARGETS: ReadonlySet<string> = new Set([
  'report_line_accounts_source_key',
  'reportLineId',
  'accountId',
  'method',
  'contraAccountId',
  'term',
]);

/** 5a when the index refused the save (two saves at once, E16); else the error. */
export const toReportLineWriteError = (error: unknown): unknown =>
  uniqueViolationFields(error).some((field) => SOURCE_TARGETS.has(field))
    ? reportLineRefusal({ code: EApiErrorCode.ReportLineAccountTaken, mentions: [] })
    : error;

/** A line of a statement: read only on the screen, changed by the seed update alone (QT-24). */
export const composeReportLineEntry = (id: string, before: object, after: object): IAuditEntry => ({
  action: EAuditAction.Update,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.ReportLine,
  objectId: id,
  companyId: null,
  before: { ...before },
  after: { ...after },
});

/** The rows are shared by the group: a line of the log belongs to no company. */
export const composeReportLineAccountEntry = (
  action: EAuditAction,
  id: string,
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.ReportLineAccount,
  objectId: id,
  companyId: null,
  before: before && { ...before },
  after: after && { ...after },
});
