import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/** A merged partner is read-only: what it had now belongs to the partner kept. */
export const partnerMergedError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerMerged,
    'A merged partner cannot change',
  );

/** QT-01: another partner carries the code, or carried it before its code changed. */
export const partnerCodeTakenError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerCodeTaken,
    'Partner code already in use',
  );
