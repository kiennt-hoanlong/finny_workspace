import { IWorkingCompany } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CompanyRole, CompanyStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { chooseWorkingCompany, IWorkingCompanyChoice } from './auth.rules';

const COMPANY_SELECT = { id: true, code: true, name: true } as const;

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
    const activeCompanies = await tx.company.findMany({
      where: { status: CompanyStatus.ACTIVE, userRoles: { some: { userId } } },
      orderBy: { code: 'asc' },
      select: COMPANY_SELECT,
    });
    const defaultCompany =
      defaultCompanyId === null
        ? null
        : await tx.company.findUnique({
            where: { id: defaultCompanyId },
            select: { ...COMPANY_SELECT, status: true },
          });
    return chooseWorkingCompany({
      employeeStatuses: employees.map((employee) => employee.status),
      activeCompanies,
      defaultCompany,
    });
  }

  findById(id: string | null): Promise<IWorkingCompany | null> {
    return id === null
      ? Promise.resolve(null)
      : this.prisma.company.findUnique({ where: { id }, select: COMPANY_SELECT });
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

  async isAdministrator(userId: string): Promise<boolean> {
    const held = await this.prisma.userCompanyRole.count({
      where: { userId, role: CompanyRole.COMPANY_ADMIN },
    });
    return held > 0;
  }
}
