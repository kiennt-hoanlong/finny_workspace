import { EApiErrorCode, EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IMappingConflict } from './cash-flow-mapping.rules';

/** A refused change of the mapping, read by the frontend through its code. */
export const cashFlowMappingRefusal = ({ code, mentions }: IMappingConflict): AppException =>
  new AppException(
    code === EApiErrorCode.CashFlowMappingFieldRequired
      ? HttpStatus.BAD_REQUEST
      : HttpStatus.CONFLICT,
    code,
    `Cash flow mapping refused: ${code}`,
    { mentions },
  );

/** The unique index on the three columns that name a row (QT-90 c), by name or by its columns. */
const KEY_TARGETS: ReadonlySet<string> = new Set([
  'cash_flow_mappings_direction_contraAccountId_sampleEntryId_key',
  'direction',
  'contraAccountId',
  'sampleEntryId',
]);

/** 5a decided by the index: two saves of one row at once (E32). */
export const isMappingKeyViolation = (error: unknown): boolean =>
  uniqueViolationFields(error).some((field) => KEY_TARGETS.has(field));

/** The mapping is shared by the group: a line of the log belongs to no company. */
export const composeMappingEntry = (
  action: EAuditAction,
  id: string,
  before: object | null,
  after: object | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.CashFlowMapping,
  objectId: id,
  companyId: null,
  before: before && { ...before },
  after: after && { ...after },
});
