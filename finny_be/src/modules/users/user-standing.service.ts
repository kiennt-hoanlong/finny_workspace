import {
  ECompanyStatus,
  ELastHolderKind,
  EUserStandingKind,
  ILastHolder,
  IUserStanding,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CompanyRole, Prisma } from '@prisma/client';
import { ACTIVE_USER_WHERE } from './active-user';

const GUARDED_ROLES = [
  [CompanyRole.COMPANY_ADMIN, ELastHolderKind.Administrator],
  [CompanyRole.CEO, ELastHolderKind.Ceo],
] as const;

const COMPANY_NAME = { select: { name: true } } as const;

/**
 * What a company would lose with an account: its last active administrator or director (FIN-01
 * QT-11), and the records that name the account's owner (UC 4.5, 5a). Every read goes through the
 * client it is given, so a lock can check and write in one transaction (QT-11a).
 */
@Injectable()
export class UserStandingService {
  /**
   * The active companies where this user is the only active holder of the administrator or the
   * director role. Empty for a user who is not active: they are not counted as a holder anyway.
   * Inactive companies are not looked at (QT-11 c).
   */
  async findLastHolders(client: Prisma.TransactionClient, userId: string): Promise<ILastHolder[]> {
    const holder = await client.user.findFirst({
      where: { id: userId, ...ACTIVE_USER_WHERE },
      select: {
        companyRoles: {
          where: {
            role: { in: GUARDED_ROLES.map(([role]) => role) },
            company: { status: ECompanyStatus.Active },
          },
          orderBy: { company: { code: 'asc' } },
          select: { role: true, companyId: true, company: COMPANY_NAME },
        },
      },
    });
    const lastOf = new Map<CompanyRole, string[]>();
    // One after the other: a transaction has a single connection.
    for (const { role, companyId, company } of holder?.companyRoles ?? []) {
      const others = await client.userCompanyRole.count({
        where: { companyId, role, userId: { not: userId }, user: ACTIVE_USER_WHERE },
      });
      if (others === 0) {
        lastOf.set(role, [...(lastOf.get(role) ?? []), company.name]);
      }
    }
    return GUARDED_ROLES.flatMap(([role, kind]) => {
      const companyNames = lastOf.get(role);
      return companyNames ? [{ kind, companyNames }] : [];
    });
  }

  /** Where the user still stands as chief accountant, legal representative, department head or custodian. */
  async findStandings(client: Prisma.TransactionClient, userId: string): Promise<IUserStanding[]> {
    const companies = await client.company.findMany({
      where: { OR: [{ chiefAccountantId: userId }, { legalRepId: userId }] },
      orderBy: { code: 'asc' },
      select: { id: true, name: true, chiefAccountantId: true, legalRepId: true },
    });
    const departments = await client.department.findMany({
      where: { headUserId: userId },
      orderBy: [{ company: { code: 'asc' } }, { code: 'asc' }],
      select: { id: true, name: true, companyId: true, company: COMPANY_NAME },
    });
    // FIN-02 QT-80: only a source in use (issue #20).
    const sources = await client.cashSource.findMany({
      where: { custodianUserId: userId, status: 'ACTIVE' },
      orderBy: [{ company: { code: 'asc' } }, { code: 'asc' }],
      select: { id: true, code: true, name: true, companyId: true, company: COMPANY_NAME },
    });
    const ofCompany = (
      kind: EUserStandingKind,
      holder: 'chiefAccountantId' | 'legalRepId',
    ): IUserStanding[] =>
      companies
        .filter((company) => company[holder] === userId)
        .map(({ id, name }) => ({
          kind,
          companyId: id,
          companyName: name,
          departmentId: null,
          departmentName: null,
          cashSourceId: null,
          cashSourceLabel: null,
        }));
    return [
      ...ofCompany(EUserStandingKind.ChiefAccountant, 'chiefAccountantId'),
      ...ofCompany(EUserStandingKind.LegalRepresentative, 'legalRepId'),
      ...departments.map(({ id, name, companyId, company }) => ({
        kind: EUserStandingKind.DepartmentHead,
        companyId,
        companyName: company.name,
        departmentId: id,
        departmentName: name,
        cashSourceId: null,
        cashSourceLabel: null,
      })),
      ...sources.map(({ id, code, name, companyId, company }) => ({
        kind: EUserStandingKind.Custodian,
        companyId,
        companyName: company.name,
        departmentId: null,
        departmentName: null,
        cashSourceId: id,
        cashSourceLabel: `${code} ${name}`,
      })),
    ];
  }
}
