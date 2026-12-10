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
