import { IProfileEmployment, IProfileRole, IUserResignation } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { EmployeeStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

const toDateOnly = (date: Date | null): string | null => date?.toISOString().slice(0, 10) ?? null;

/** Where a user works and which roles they hold, as "my profile" and the user page show them. */
@Injectable()
export class UserAffiliationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findEmployments(userId: string): Promise<IProfileEmployment[]> {
    const employees = await this.prisma.employee.findMany({
      where: { userId },
      orderBy: { company: { code: 'asc' } },
      select: {
        companyId: true,
        jobTitle: true,
        resignationDate: true,
        company: { select: { name: true } },
        department: { select: { name: true } },
        headOf: { orderBy: { code: 'asc' }, select: { name: true } },
      },
    });
    return employees.map(({ company, department, headOf, resignationDate, ...employee }) => ({
      ...employee,
      companyName: company.name,
      departmentName: department.name,
      headOf: headOf.map((headed) => headed.name),
      resignationDate: toDateOnly(resignationDate),
    }));
  }

  /** The department and job title of the user's employee record at one company (QT-19 b). */
  async findPosition(
    userId: string,
    companyId: string | null,
  ): Promise<{ departmentName: string | null; jobTitle: string | null }> {
    const employee =
      companyId === null
        ? null
        : await this.prisma.employee.findUnique({
            where: { companyId_userId: { companyId, userId } },
            select: { jobTitle: true, department: { select: { name: true } } },
          });
    return {
      departmentName: employee?.department.name ?? null,
      jobTitle: employee?.jobTitle ?? null,
    };
  }

  /** Whether an employee record of any company, ended or not, is linked to the user. */
  async hasEmployeeRecord(userId: string): Promise<boolean> {
    return (await this.prisma.employee.count({ where: { userId } })) > 0;
  }

  /** The employee records of the user that have ended, by company code. */
  async findResignations(userId: string): Promise<IUserResignation[]> {
    const ended = await this.prisma.employee.findMany({
      where: { userId, status: EmployeeStatus.RESIGNED, resignationDate: { not: null } },
      orderBy: { company: { code: 'asc' } },
      select: { code: true, resignationDate: true, company: { select: { name: true } } },
    });
    return ended.map(({ code, resignationDate, company }) => ({
      employeeCode: code,
      companyName: company.name,
      resignationDate: toDateOnly(resignationDate) ?? '',
    }));
  }

  async findRoles(userId: string): Promise<IProfileRole[]> {
    const roles = await this.prisma.userCompanyRole.findMany({
      where: { userId },
      orderBy: [{ company: { code: 'asc' } }, { role: 'asc' }],
      select: {
        companyId: true,
        role: true,
        company: { select: { name: true } },
        roleDefinition: { select: { displayName: true } },
      },
    });
    return roles.map(({ company, roleDefinition, ...role }) => ({
      ...role,
      companyName: company.name,
      roleName: roleDefinition.displayName,
    }));
  }
}
