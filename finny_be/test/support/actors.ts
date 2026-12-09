import { randomUUID } from 'node:crypto';
import { EUserRole, ILoginResult } from '@finny/shared';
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

export const registerAdmin = (app: ITestApp): Promise<IActor> =>
  register(app, { role: EUserRole.Admin });

let companySerial = 0;

export const createCompany = (
  app: ITestApp,
  data: Partial<Prisma.CompanyUncheckedCreateInput> = {},
): Promise<{ id: string; code: string; name: string }> => {
  companySerial += 1;
  // Only one company may have no parent, so every later one hangs under the first.
  return app.prisma.$transaction(async (tx) => {
    const root = await tx.company.findFirst({ where: { parentCompanyId: null } });
    return tx.company.create({
      data: {
        code: `C${String(companySerial).padStart(4, '0')}`,
        name: `Company ${companySerial}`,
        status: CompanyStatus.ACTIVE,
        parentCompanyId: root?.id ?? null,
        ...data,
      },
      select: { id: true, code: true, name: true },
    });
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
