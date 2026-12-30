import { EApiErrorCode, IPartnerOldBalance, IPartnerRoleHold } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';

/**
 * A page asked for a partner that is not there, by an old link for one: a partner deleted since is
 * named by its code, which its row still holds (MSG-CHUNG-11).
 */
export const missingPartnerError = async (
  db: Prisma.TransactionClient,
  id: string,
): Promise<AppException> => {
  const deleted = await db.partner.findUnique({ where: { id }, select: { code: true } });
  return new AppException(
    HttpStatus.NOT_FOUND,
    EApiErrorCode.NotFound,
    'Partner not found',
    deleted ? { mentions: [deleted.code] } : {},
  );
};

/**
 * A merged partner is read-only: what it had now belongs to the partner kept. `merged` names both,
 * for the page of the partner merged (MSG-CHUNG-05).
 */
export const partnerMergedError = (merged?: {
  code: string;
  mergedInto: { code: string } | null;
}): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerMerged,
    'A merged partner cannot change',
    merged?.mergedInto ? { mentions: [merged.code, merged.mergedInto.code] } : {},
  );

/** QT-22 g: "Dùng đối tác này" on a partner not in use, which has to be used again first. */
export const partnerInactiveError = (code: string): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerInactive,
    `Partner ${code} is inactive: choose to use it again (QT-22 g)`,
  );

/** UC 4.3 step 5: a name that came with a merge, or the one the partner had before, stays. */
export const partnerAliasKeptError = (name: string): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerAliasKept,
    'Only an alias kept by "Dùng đối tác này" is taken off',
    { mentions: [name] },
  );

/** FIN-21 UC-05 E5: a partner holds a file once. */
export const partnerFileAlreadyAttachedError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerFileAlreadyAttached,
    'The partner already holds this file',
  );

/** FIN-21 QT-22: only its uploader attaches a file, once, and one never attached goes after a day. */
export const partnerFileNotAttachableError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerFileNotAttachable,
    'The file is not one the caller uploaded for a partner, or was taken already',
  );

/** UC 4.3 step 7: the code before a code change, or of a partner merged into it, stays. */
export const partnerOldCodeKeptError = (code: string): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerOldCodeKept,
    'Only the code of an Excel row is taken off',
    { mentions: [code] },
  );

/** UC 4.2 S3c: what is open under a role keeps the partner in it, at whatever company. */
export const partnerRoleInUseError = (holds: IPartnerRoleHold[]): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerRoleInUse,
    'The partner still has something open under the role',
    { details: holds },
  );

/** UC 4.7 3d: asks before an account with a balance is left; "Vẫn lưu" sends the setting again. */
export const partnerOldBalanceLeftError = (left: IPartnerOldBalance[]): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerOldBalanceLeft,
    'The partner still has a balance on an account the company stops using for it',
    { details: left },
  );

/**
 * QT-01: another partner carries the code, or has it as an old code. Without `code`, it is one Finny
 * picked and lost to a partner saved at the same moment.
 */
export const partnerCodeTakenError = (code?: string | null): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerCodeTaken,
    'Partner code already in use',
    code ? { mentions: [code] } : {},
  );

/** QT-35 b: the codes of groups are compared as they are stored, in upper case. */
export const partnerGroupCodeTakenError = (code: string): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerGroupCodeTaken,
    'Partner group code already in use',
    { mentions: [code] },
  );

/** UC 4.1 8d: only a group no partner is in is deleted. */
export const partnerGroupHasPartnersError = (partnerCount: number): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerGroupHasPartners,
    `${partnerCount} partners are in the group, so it cannot be deleted`,
    { mentions: [String(partnerCount)] },
  );

/** QT-37 b (UC 4.8 3d, 4.9 1e): "Khách lẻ" is neither deleted nor merged. */
export const partnerIsWalkInError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerIsWalkIn,
    '"Khách lẻ" is shared by every company: it is neither deleted nor merged',
  );

/** UC 4.8 3a: a partner that entries name is only stopped. */
export const partnerHasEntriesError = (entryCount: number): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerHasEntries,
    `${entryCount} entries name the partner, so it cannot be deleted`,
    { mentions: [String(entryCount)] },
  );

/** UC 4.8 3f: the customer of a project is only stopped. One answer for one project or many. */
export const partnerIsProjectCustomerError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerIsProjectCustomer,
    'The partner is the customer of a project, so it cannot be deleted',
  );

/** UC 4.8 3b: a partner of a confirmed merge, kept or merged, is only stopped. */
export const partnerInConfirmedMergeError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerInConfirmedMerge,
    'A partner that took part in a confirmed merge cannot be deleted',
  );
