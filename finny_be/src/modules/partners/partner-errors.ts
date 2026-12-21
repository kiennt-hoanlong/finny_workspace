import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/**
 * "Hai người sửa cùng lúc" (FIN-03 mục 6): the record is no longer as the page read it, by the
 * `updatedAt` the page sent back. `undefined`: the page sent none, so nothing is checked. `null`:
 * the page read no record, as a company that had saved no setting. Called inside the serializable
 * transaction that writes, so a save in between makes one of the two fail and retry.
 */
export const assertUnchangedSince = (
  updatedAt: Date | null,
  expectedUpdatedAt: string | null | undefined,
): void => {
  if (expectedUpdatedAt === undefined) {
    return;
  }
  const expected = expectedUpdatedAt === null ? null : new Date(expectedUpdatedAt).getTime();
  if ((updatedAt?.getTime() ?? null) !== expected) {
    throw new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.ChangedSinceRead,
      'Someone saved the record after the page read it',
    );
  }
};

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

/** UC 4.8 3a: a partner that entries name is only stopped. */
export const partnerHasEntriesError = (entryCount: number): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerHasEntries,
    `${entryCount} entries name the partner, so it cannot be deleted`,
    { mentions: [String(entryCount)] },
  );

/** UC 4.2 S3a (QT-26 a): the books name the partner under what these fields say. */
export const partnerIdentityLockedError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerIdentityLocked,
    'The tax code, the kind and the foreign flag of a partner with posted entries cannot change',
  );

/** UC 4.8 3b: a partner of a confirmed merge, kept or merged, is only stopped. */
export const partnerInConfirmedMergeError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerInConfirmedMerge,
    'A partner that took part in a confirmed merge cannot be deleted',
  );
