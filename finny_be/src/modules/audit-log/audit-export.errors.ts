import { AUDIT_EXPORT_MAX_ROWS, EApiErrorCode } from '@finny/shared';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/** The refusals of "Xuất Excel" (FIN-21 UC-04), each read by the screen from its code. */
export const auditExportErrors = {
  /** E1. */
  empty: (): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.AuditExportEmpty,
      'No line matches the filters',
    ),
  /** E3. */
  tooLarge: (): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.AuditExportTooLarge,
      `More than ${AUDIT_EXPORT_MAX_ROWS} lines match the filters`,
    ),
  notReady: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.AuditExportNotReady,
      'The file of this export is not written yet',
    ),
  /** An export of someone else answers like one that does not exist. */
  notFound: (): NotFoundException => new NotFoundException('No such export'),
};
