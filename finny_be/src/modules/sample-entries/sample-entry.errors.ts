import { EApiErrorCode, EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { ISampleEntryConflict } from './sample-entry.rules';

/** Refusals that depend on the input alone; the others depend on what is stored. */
const INPUT_REFUSALS: ReadonlySet<EApiErrorCode> = new Set([
  EApiErrorCode.SampleEntryNameRequired,
  EApiErrorCode.SampleEntryLineNoTaken,
  EApiErrorCode.SampleEntryNoLines,
  EApiErrorCode.SampleEntryLineAccountMissing,
]);

/** A refused change of a sample transaction, read by the frontend through its code. */
export const sampleEntryRefusal = ({ code, mentions }: ISampleEntryConflict): AppException =>
  new AppException(
    INPUT_REFUSALS.has(code) ? HttpStatus.BAD_REQUEST : HttpStatus.CONFLICT,
    code,
    `Sample entry refused: ${code}`,
    { mentions },
  );

/**
 * The unique indexes on the code: as typed, and ignoring case (QT-48 a). Prisma names an
 * expression index by the expression Postgres reports, so both the names and the targets are here.
 */
const CODE_TARGETS: ReadonlySet<string> = new Set([
  'code',
  'sample_entries_code_key',
  'sample_entries_code_ci_key',
  'upper(code::text)',
]);

/** 4a when an index on the code refused the save (two saves at once, E07); else the error. */
export const toSampleEntryWriteError = (error: unknown, code: string): unknown =>
  uniqueViolationFields(error).some((field) => CODE_TARGETS.has(field))
    ? sampleEntryRefusal({ code: EApiErrorCode.SampleEntryCodeTaken, mentions: [code] })
    : error;

/** Sample transactions are shared by the group: a line of the log belongs to no company. */
export const composeSampleEntryEntry = (
  action: EAuditAction,
  id: string,
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.SampleEntry,
  objectId: id,
  companyId: null,
  before: before && { ...before },
  after: after && { ...after },
});
