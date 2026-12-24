import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  composePermissionCode,
  EAuditModule,
  ECompanyStatus,
  EPermissionAction,
  ILoginResult,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole, EmployeeStatus, Prisma, User } from '@prisma/client';
import * as argon2 from 'argon2';
import { LoginFailureWindowService } from '../../src/modules/auth/login-failure-window.service';
import { InitialSetupService } from '../../src/modules/setup/initial-setup.service';
import { TPersonKey, TSetupData } from '../../src/modules/setup/setup-data.schema';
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
 * cells switched on. The old ADMIN role gives nothing on the user routes, so it is not set.
 */
export const registerAdmin = async (app: ITestApp): Promise<IActor> => {
  const company = await createCompany(app);
  const user = await createUser(app, { defaultCompanyId: company.id });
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
        status: ECompanyStatus.Active,
        parentCompanyId: root?.id ?? null,
        ...data,
      },
      select: { id: true, code: true, name: true, shortName: true, status: true },
    });
    return { ...company, isActive: status === ECompanyStatus.Active };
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

export const SETUP_SAMPLE: TSetupData = JSON.parse(
  readFileSync(path.resolve(__dirname, '../../prisma/setup-data.example.json'), 'utf8'),
) as TSetupData;

export interface IGroup {
  hoanLong: IWorkingCompany;
  mindra: IWorkingCompany;
  people: Record<TPersonKey, User>;
}

/**
 * The data of the setup script (FIN-01 QT-47): Hoàn Long, Mindra and the eight accounts with
 * their roles, employee records and the default permission matrix. Every account can sign in with
 * `PASSWORD`, as if its owner had already replaced the temporary one; the administrator opens in
 * Mindra. The mails of the setup are dropped.
 */
export const setUpGroup = async (app: ITestApp): Promise<IGroup> => {
  await app.get(InitialSetupService).run(SETUP_SAMPLE);
  await app.prisma.user.updateMany({
    data: { passwordHash: await passwordHash, mustChangePassword: false, tempPasswordUntil: null },
  });
  await app.prisma.notificationOutbox.deleteMany();
  app.outbox.length = 0;
  // The eight addresses are the same for every test, and Redis is not emptied between tests: the
  // wrong passwords an earlier test typed would count against the accounts of this one.
  await app
    .get(LoginFailureWindowService)
    .forget(Object.values(SETUP_SAMPLE.people).map(({ email }) => email));
  const companyOf = async (code: string): Promise<IWorkingCompany> => {
    const { status, ...company } = await app.prisma.company.findUniqueOrThrow({
      where: { code },
      select: { id: true, code: true, name: true, shortName: true, status: true },
    });
    return { ...company, isActive: status === ECompanyStatus.Active };
  };
  const [hoanLong, mindra] = [await companyOf('HL'), await companyOf('MDR')];
  await app.prisma.user.update({
    where: { email: SETUP_SAMPLE.people.administrator.email },
    data: { defaultCompanyId: mindra.id },
  });
  const keys = Object.keys(SETUP_SAMPLE.people) as TPersonKey[];
  const people = Object.fromEntries(
    await Promise.all(
      keys.map(async (key) => [
        key,
        await app.prisma.user.findUniqueOrThrow({
          where: { email: SETUP_SAMPLE.people[key].email },
        }),
      ]),
    ),
  ) as Record<TPersonKey, User>;
  return { hoanLong, mindra, people };
};

export interface ISession {
  token: string;
  /** The working company, sent with every write. */
  companyId: string;
  userId: string;
}

/** Signs an existing account in; `companyId` moves the session to another company first. */
export const openSession = async (
  app: ITestApp,
  email: string,
  { companyId, ...options }: ISignInOptions & { companyId?: string } = {},
): Promise<ISession> => {
  const reply = await signIn(app, email, options);
  if (reply.status !== 200) {
    throw new Error(`login of ${email} answered ${reply.status}: ${JSON.stringify(reply.body)}`);
  }
  const { accessToken: token, user } = loginResultSchema.parse(reply.data);
  if (companyId && companyId !== user.activeCompany?.id) {
    const moved = await app.api.post('/auth/active-company', { token, body: { companyId } });
    if (moved.status >= 300) {
      throw new Error(`switching company answered ${moved.status}`);
    }
  }
  return { token, companyId: companyId ?? user.activeCompany?.id ?? '', userId: user.id };
};

/** Waits for something that happens after the answer: a notice being mailed. */
export const waitFor = async (isDone: () => boolean | Promise<boolean>): Promise<void> => {
  const deadline = Date.now() + 10_000;
  while (!(await isDone())) {
    if (Date.now() > deadline) {
      throw new Error('Waited ten seconds for something that did not happen');
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 25);
    });
  }
};
