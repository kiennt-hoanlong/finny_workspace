import { EAuditAction } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeEmployeeEntry } from '../../employees/employee-store';
import { EMPTY_PLAN, ISeedUpdatePlan, ISeedUpdateStep } from '../seed-update-step';

export interface IStaleRecord {
  id: string;
  companyId: string;
  companyCode: string;
  code: string;
  fullName: string;
  name: string;
}

export const planLinkedEmployeeNames = (stale: IStaleRecord[]): ISeedUpdatePlan => ({
  ...EMPTY_PLAN,
  changes: stale.map(({ id, companyId, companyCode, code, fullName, name }) => ({
    text: `Hồ sơ ${code} của ${companyCode}, họ và tên: ${fullName} -> ${name}`,
    write: async (tx) => {
      await tx.employee.update({ where: { id }, data: { fullName: name } });
    },
    entry: composeEmployeeEntry(EAuditAction.Update, id, companyId, {
      before: { fullName },
      after: { fullName: name },
    }),
  })),
});

/**
 * FIN-01 QT-21 l (TASK-1419): a record linked to an account goes by the name of the account. Until
 * the release with `employeeNameLogSeq`, a new name of the account did not reach its records. Nobody
 * can have typed the name of a linked record, so there is none to keep. The line of the audit log
 * each change writes is what an entry posted before finds the old name by.
 */
export const linkedEmployeeNamesStep: ISeedUpdateStep = {
  name: 'linked-employee-names',
  title: 'Hồ sơ nhân viên đã nối tài khoản mang họ tên của tài khoản',
  plan: async (tx, { isWriting }) => {
    if (isWriting) {
      // The account before its records, as a new name typed on the user page takes them.
      await tx.$queryRaw`
        SELECT u."id" FROM "users" AS u
        WHERE EXISTS (
          SELECT 1 FROM "employees" AS e WHERE e."userId" = u."id" AND e."fullName" <> u."name"
        )
        ORDER BY u."id"
        FOR SHARE OF u`;
    }
    const stale = await tx.$queryRaw<IStaleRecord[]>`
      SELECT e."id", e."companyId", c."code" AS "companyCode", e."code", e."fullName", u."name"
      FROM "employees" AS e
      JOIN "users" AS u ON u."id" = e."userId"
      JOIN "companies" AS c ON c."id" = e."companyId"
      WHERE e."fullName" <> u."name"
      ORDER BY c."code", e."code"
      ${isWriting ? Prisma.sql`FOR UPDATE OF e FOR SHARE OF u` : Prisma.empty}`;
    return planLinkedEmployeeNames(stale);
  },
};
