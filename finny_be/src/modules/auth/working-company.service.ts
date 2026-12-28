import { ECompanyStatus, IWorkingCompany } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Company, CompanyRole, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { chooseWorkingCompany, IWorkingCompanyChoice } from './auth.rules';

const COMPANY_SELECT = { id: true, code: true, name: true, shortName: true, status: true } as const;

type TCompanyRow = Pick<Company, keyof typeof COMPANY_SELECT>;

const toWorkingCompany = ({ status, ...company }: TCompanyRow): IWorkingCompany => ({
  ...company,
  isActive: status === ECompanyStatus.Active,
});

/** Reads what the rules in `auth.rules` need about a user's companies, roles and employee records. */
@Injectable()
export class WorkingCompanyService {
  constructor(private readonly prisma: PrismaService) {}

  async chooseAtLogin(
    tx: Prisma.TransactionClient,
    userId: string,
    defaultCompanyId: string | null,
  ): Promise<IWorkingCompanyChoice> {
    // One after the other: a transaction has a single connection.
    const employees = await tx.employee.findMany({ where: { userId }, select: { status: true } });
    const companies = await tx.company.findMany({
      where: { userRoles: { some: { userId } } },
      orderBy: { code: 'asc' },
      select: COMPANY_SELECT,
    });
    const defaultCompany =
      defaultCompanyId === null
        ? null
        : await tx.company.findUnique({
            where: { id: defaultCompanyId },
            select: COMPANY_SELECT,
          });
    return chooseWorkingCompany({
      employeeStatuses: employees.map((employee) => employee.status),
      companies: companies.map(toWorkingCompany),
      defaultCompany: defaultCompany && toWorkingCompany(defaultCompany),
    });
  }

  async findById(id: string | null): Promise<IWorkingCompany | null> {
    if (id === null) {
      return null;
    }
    const company = await this.prisma.company.findUnique({ where: { id }, select: COMPANY_SELECT });
    return company && toWorkingCompany(company);
  }

  /** The companies a user may work in: every one they hold a role at, inactive or not (QT-08 a). */
  async findSelectable(userId: string): Promise<IWorkingCompany[]> {
    const companies = await this.prisma.company.findMany({
      where: { userRoles: { some: { userId } } },
      orderBy: { code: 'asc' },
      select: COMPANY_SELECT,
    });
    return companies.map(toWorkingCompany);
  }

  /** Every company the user holds a role at, for the audit line of a change to the account. */
  async findRoleCompanyIds(tx: Prisma.TransactionClient, userId: string): Promise<string[]> {
    const roles = await tx.userCompanyRole.findMany({
      where: { userId },
      distinct: ['companyId'],
      select: { companyId: true },
    });
    return roles.map((role) => role.companyId);
  }

  /** The same outside a transaction, for a refusal: it changes nothing. */
  findCurrentRoleCompanyIds(userId: string): Promise<string[]> {
    return this.findRoleCompanyIds(this.prisma, userId);
  }

  async isAdministrator(userId: string): Promise<boolean> {
    const held = await this.prisma.userCompanyRole.count({
      where: { userId, role: CompanyRole.COMPANY_ADMIN },
    });
    return held > 0;
  }

  /** FIN-01 QT-10a a: holds the director role at any company, and is active (QT-10 b). */
  async isActiveDirector(userId: string): Promise<boolean> {
    const held = await this.prisma.userCompanyRole.count({
      where: { userId, role: CompanyRole.CEO, user: ACTIVE_USER_WHERE },
    });
    return held > 0;
  }
}
