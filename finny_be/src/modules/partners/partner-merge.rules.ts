import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

export interface IMergeMembership {
  groupId: string;
  group: { isActive: boolean };
}

export interface IMergeBankAccount {
  bankId: string;
  accountNo: string;
  branch: string | null;
  accountHolder: string | null;
  /** Copied as it is: an account the source stopped using stays stopped. */
  isActive: boolean;
}

/** What a merge reads of each partner it touches, inside its transaction. */
export interface IMergeCandidate {
  id: string;
  status: EPartnerStatus;
  internalCompanyId: string | null;
  groups: IMergeMembership[];
  bankAccounts: IMergeBankAccount[];
  /** Its code changes still waiting for approval. */
  codeChanges: { id: string }[];
}

/** What the partner kept takes from the sources: only what it lacks, each once. */
export interface IMergeCopies {
  groupIds: string[];
  bankAccounts: IMergeBankAccount[];
}

const isMerged = ({ status }: IMergeCandidate): boolean => status === EPartnerStatus.Merged;

/**
 * Why the sources cannot be merged into the target, or `null` when they can.
 * - A merged partner is read-only and must stay the end of the line, so it can neither be kept
 *   nor be merged again.
 * - One of our own companies is not a duplicate: merging it away would lose what makes its
 *   transactions internal.
 * - A code change waiting for approval would end on a read-only partner.
 */
export const findMergeRefusal = (
  target: IMergeCandidate,
  sources: IMergeCandidate[],
): AppException | null => {
  if (isMerged(target) || sources.some(isMerged)) {
    return new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.PartnerMerged,
      'A merged partner can take no part in a merge',
    );
  }
  if (sources.some(({ internalCompanyId }) => internalCompanyId !== null)) {
    return new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.PartnerMergeInvalid,
      'One of our own companies cannot be merged into another partner',
    );
  }
  if (sources.some(({ codeChanges }) => codeChanges.length > 0)) {
    return new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.PartnerCodeChangePending,
      'A partner waiting for a code change cannot be merged',
    );
  }
  return null;
};

const accountKey = ({ bankId, accountNo }: IMergeBankAccount): string => `${bankId}/${accountNo}`;

/**
 * The groups and bank accounts the target lacks. An inactive group takes no new partner, so its
 * memberships are not copied: the merged partner keeps them, as it keeps everything it had.
 */
export const planMergeCopies = (
  target: IMergeCandidate,
  sources: IMergeCandidate[],
): IMergeCopies => {
  const groupIds = new Set(target.groups.map(({ groupId }) => groupId));
  const accounts = new Set(target.bankAccounts.map(accountKey));
  const copies: IMergeCopies = { groupIds: [], bankAccounts: [] };
  for (const source of sources) {
    for (const { groupId, group } of source.groups) {
      if (group.isActive && !groupIds.has(groupId)) {
        groupIds.add(groupId);
        copies.groupIds.push(groupId);
      }
    }
    for (const account of source.bankAccounts) {
      if (!accounts.has(accountKey(account))) {
        accounts.add(accountKey(account));
        copies.bankAccounts.push(account);
      }
    }
  }
  return copies;
};
