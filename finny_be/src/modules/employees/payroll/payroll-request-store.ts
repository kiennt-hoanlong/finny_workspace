import { ECompanyRole, ECompanyStatus, EDepartmentStatus, EEmployeeStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { ACTIVE_USER_WHERE } from '../../users/active-user';
import { IConfirmerFacts } from './payroll-request.rules';

/**
 * QT-44.4: the users for whom a record is their own: the account linked to it, and the accounts
 * linked to records of other companies with the same citizen id. An empty citizen id matches none.
 */
export const findOwnerIds = async (
  tx: Prisma.TransactionClient,
  record: { userId: string | null; citizenIdHash: string | null },
): Promise<string[]> => {
  const sameCitizen = record.citizenIdHash
    ? await tx.employee.findMany({
        where: { citizenIdHash: record.citizenIdHash, userId: { not: null } },
        select: { userId: true },
      })
    : [];
  const ids = new Set<string>(record.userId ? [record.userId] : []);
  sameCitizen.forEach(({ userId }) => {
    if (userId) {
      ids.add(userId);
    }
  });
  return [...ids];
};

/**
 * QT-44.7b a: the records a duplicate account number is warned about, those of another person.
 * Two records linked to one account are the same person's; a record nobody is linked to never is.
 */
export const composeOtherPersonWhere = (record: {
  id: string;
  userId: string | null;
}): Prisma.EmployeeWhereInput => ({
  id: { not: record.id },
  ...(record.userId === null ? {} : { OR: [{ userId: null }, { userId: { not: record.userId } }] }),
});

/** The filter "Thiếu tệp" (Bảng 3.8): the requests `isMissingFile` marks. */
export const MISSING_FILE_WHERE = {
  documentId: null,
  employee: { personalDataErasedAt: null },
} as const satisfies Prisma.PayrollAccountRequestWhereInput;

/** Who may confirm across the group now, whatever the request: read once, used for each. */
export type TConfirmerDirectory = Pick<
  IConfirmerFacts,
  'companies' | 'parentIds' | 'hrHeads' | 'ceos'
>;

/**
 * The people of QT-44.5 as they stand now. An HR head is the head of a department that carries
 * the mark and is in use, with a working record at that company and an active account (QT-17 d, h;
 * the foreign key of the head already asks for a record linked there). A director is an active
 * holder of the role. Only active companies count (QT-16.2); `parentIds` alone
 * knows the inactive ones, to find who confirms for a record there.
 */
export const findConfirmerDirectory = async (
  tx: Prisma.TransactionClient,
): Promise<TConfirmerDirectory> => {
  const [companies, marked, directors] = await Promise.all([
    tx.company.findMany({
      select: { id: true, code: true, parentCompanyId: true, status: true },
    }),
    tx.department.findMany({
      where: {
        isHrDepartment: true,
        status: EDepartmentStatus.Active,
        head: { status: EEmployeeStatus.Active, user: ACTIVE_USER_WHERE },
      },
      select: { companyId: true, headUserId: true },
    }),
    tx.userCompanyRole.findMany({
      where: { role: ECompanyRole.Ceo, user: ACTIVE_USER_WHERE },
      select: { userId: true, companyId: true },
    }),
  ]);
  const hrHeads: Record<string, string> = {};
  marked.forEach(({ companyId, headUserId }) => {
    if (headUserId !== null) {
      hrHeads[companyId] = headUserId;
    }
  });
  const ceos: Record<string, string[]> = {};
  directors.forEach(({ userId, companyId }) => {
    ceos[companyId] = [...(ceos[companyId] ?? []), userId];
  });
  return {
    companies: companies
      .filter(({ status }) => status === ECompanyStatus.Active)
      .map(({ id, code, parentCompanyId }) => ({ id, code, parentId: parentCompanyId })),
    parentIds: Object.fromEntries(
      companies.map(({ id, parentCompanyId }) => [id, parentCompanyId]),
    ),
    hrHeads,
    ceos,
  };
};
