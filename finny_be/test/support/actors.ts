import { randomUUID } from 'node:crypto';
import {
  composePermissionCode,
  EAuditModule,
  EPermissionAction,
  EUserRole,
  ILoginResult,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole, CompanyStatus, EmployeeStatus, Prisma, User } from '@prisma/client';
import * as argon2 from 'argon2';
import { IReply } from './api';
import { ITestApp } from './app';
import { loginResultSchema } from './schemas';

export const PASSWORD = 'Passw0rd!e2e';

/** Hashing is slow on purpose: every account of the suite shares one hash of `PASSWORD`. */
const passwordHash = argon2.hash(PASSWORD);

export interface IActor extends ILoginResult {
  password: string;
}

/** An address no other test uses, so their counters and accounts never meet. */
export const uniqueEmail = (): string => `user-${randomUUID()}@example.com`;

/**
 * An account, written straight to the database: only an administrator creates accounts, and the
 * first one comes from the seed. Its password is `PASSWORD`.
 */
export const createUser = async (
  app: ITestApp,
  data: Partial<Prisma.UserUncheckedCreateInput> = {},
): Promise<User> =>
  app.prisma.user.create({
    data: { email: uniqueEmail(), name: 'Test User', passwordHash: await passwordHash, ...data },
  });

export interface ISignInOptions {
  password?: string;
  ip?: string;
  headers?: Record<string, string>;
}

export const signIn = (
  app: ITestApp,
  email: string,
  { password = PASSWORD, ip, headers }: ISignInOptions = {},
): Promise<IReply> => app.api.post('/auth/login', { body: { email, password }, ip, headers });

/** A new account, signed in through the API. */
export const register = async (
  app: ITestApp,
  data: Partial<Prisma.UserUncheckedCreateInput> = {},
): Promise<IActor> => {
  const user = await createUser(app, data);
  const reply = await signIn(app, user.email);
  if (reply.status !== 200) {
    throw new Error(`login answered ${reply.status}: ${JSON.stringify(reply.body)}`);
  }
  return { ...loginResultSchema.parse(reply.data), password: PASSWORD };
};

/** Switches cells of the permission matrix on for a role (the matrix is shared by every company). */
export const allow = async (
  app: ITestApp,
  role: CompanyRole,
  cells: readonly [EAuditModule, EPermissionAction][],
): Promise<void> => {
  await app.prisma.rolePermission.createMany({
    data: cells.map(([module, action]) => ({
      role,
      permissionCode: composePermissionCode(module, action),
    })),
    skipDuplicates: true,
  });
};

const USER_ADMINISTRATION = [
  EPermissionAction.View,
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.Delete,
].map((action): [EAuditModule, EPermissionAction] => [EAuditModule.Fin01, action]);

/**
 * Someone who may administer users: holds the administrator role at a company, with the FIN-01
 * cells switched on. Keeps the old ADMIN role too: the rule about the last administrator of
 * the user routes still counts it.
 */
export const registerAdmin = async (app: ITestApp): Promise<IActor> => {
  const company = await createCompany(app);
  const user = await createUser(app, { role: EUserRole.Admin, defaultCompanyId: company.id });
  await grantRole(app, user.id, company.id, CompanyRole.COMPANY_ADMIN);
  await allow(app, CompanyRole.COMPANY_ADMIN, USER_ADMINISTRATION);
  const reply = await signIn(app, user.email);
  return { ...loginResultSchema.parse(reply.data), password: PASSWORD };
};

let companySerial = 0;

export const createCompany = (
  app: ITestApp,
  data: Partial<Prisma.CompanyUncheckedCreateInput> = {},
): Promise<IWorkingCompany> => {
  companySerial += 1;
  // Only one company may have no parent, so every later one hangs under the first.
  return app.prisma.$transaction(async (tx) => {
    const root = await tx.company.findFirst({ where: { parentCompanyId: null } });
    const { status, ...company } = await tx.company.create({
      data: {
        code: `C${String(companySerial).padStart(4, '0')}`,
        name: `Company ${companySerial}`,
        status: CompanyStatus.ACTIVE,
        parentCompanyId: root?.id ?? null,
        ...data,
      },
      select: { id: true, code: true, name: true, status: true },
    });
    return { ...company, isActive: status === CompanyStatus.ACTIVE };
  });
};

export const grantRole = async (
  app: ITestApp,
  userId: string,
  companyId: string,
  role: CompanyRole = CompanyRole.ACCOUNTANT,
): Promise<void> => {
  await app.prisma.userCompanyRole.create({ data: { userId, companyId, role } });
};

/** Someone signed in at a company, with the id to send as the working company of a write. */
export interface ICompanyActor extends IActor {
  companyId: string;
}

/** A new account that holds `roles` at `company`, its default company, signed in there. */
export const registerAt = async (
  app: ITestApp,
  company: IWorkingCompany,
  roles: readonly CompanyRole[],
  data: Partial<Prisma.UserUncheckedCreateInput> = {},
): Promise<ICompanyActor> => {
  const user = await createUser(app, { defaultCompanyId: company.id, ...data });
  for (const role of roles) {
    await grantRole(app, user.id, company.id, role);
  }
  const reply = await signIn(app, user.email);
  if (reply.status !== 200) {
    throw new Error(`login answered ${reply.status}: ${JSON.stringify(reply.body)}`);
  }
  return { ...loginResultSchema.parse(reply.data), password: PASSWORD, companyId: company.id };
};

/** An employee record of `userId` at the company, in a department made for it. */
export const createEmployee = async (
  app: ITestApp,
  userId: string,
  companyId: string,
  status: EmployeeStatus = EmployeeStatus.ACTIVE,
): Promise<void> => {
  const code = randomUUID().slice(0, 8);
  const department = await app.prisma.department.create({
    data: { companyId, code, name: `Department ${code}` },
  });
  await app.prisma.employee.create({
    data: {
      companyId,
      userId,
      code,
      fullName: 'Test Employee',
      departmentId: department.id,
      status,
    },
  });
};
