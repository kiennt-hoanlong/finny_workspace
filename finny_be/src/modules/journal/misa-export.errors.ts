import { EApiErrorCode, EMisaExportBlockerCode, IMisaExportBlocker } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

const unprocessable = (
  code: EApiErrorCode,
  message: string,
  details?: IMisaExportBlocker[],
): AppException => new AppException(HttpStatus.UNPROCESSABLE_ENTITY, code, message, { details });

/** The refusals of the export to MISA (FIN-13 UC 4.7, 11a to 11d). */
export const misaExportErrors = {
  /** What `POST /misa-exports` answers to blockers the check route lists. */
  blocked: (blockers: IMisaExportBlocker[]): AppException => {
    const codes = blockers.map(({ code }) => code);
    if (codes.includes(EMisaExportBlockerCode.NoEntries)) {
      return unprocessable(
        EApiErrorCode.MisaExportNothingToExport,
        'No entry of the period is closed in the MISA version',
      );
    }
    if (codes.includes(EMisaExportBlockerCode.NothingNew)) {
      return unprocessable(
        EApiErrorCode.MisaExportNothingNew,
        'Every closed entry of the period is in an export already',
      );
    }
    return unprocessable(
      EApiErrorCode.MisaExportBlocked,
      'Some accounts have no settled MISA account',
      blockers,
    );
  },

  stale: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.MisaExportStale,
      'The books or the mapping to MISA changed while the file was made; nothing was saved',
    ),

  /** Also for an export of another company: whether it exists there is not told (FIN-01 QT-08). */
  notFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.NotFound,
      'No such export at the working company',
    ),
};
