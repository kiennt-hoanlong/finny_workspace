import { ECatalogStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** A shared account a row changes to, with why no entry is posted to it, or `null`. */
export interface ISeedTargetAccount {
  id: string;
  code: string;
  problem: string | null;
}

/**
 * The shared accounts, for the rows that take only one entries are posted to (QT-48, QT-30 a; Open
 * questions 8 of US-13). Those rows are shared by the group, so only a shared child counts: an own
 * one stops the account at its company alone (QT-07).
 */
export const readTargetAccounts = async (
  tx: Prisma.TransactionClient,
): Promise<ISeedTargetAccount[]> => {
  const accounts = await tx.account.findMany({
    where: { companyId: null },
    select: { id: true, code: true, parentId: true, status: true, postingLocked: true },
  });
  const parentIds = new Set(accounts.map(({ parentId }) => parentId));
  return accounts.map(({ id, code, status, postingLocked }) => {
    const problems = [
      ...(status === ECatalogStatus.Active ? [] : ['đang Ngừng dùng']),
      ...(postingLocked ? ['đang Khóa ghi sổ'] : []),
      ...(parentIds.has(id) ? ['đã có tài khoản con dùng chung'] : []),
    ];
    return { id, code, problem: problems[0] ?? null };
  });
};
