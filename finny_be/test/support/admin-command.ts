import { CompanyRole, User } from '@prisma/client';
import { IAdminCommandArguments } from '../../src/modules/admin-command/admin-command.input';
import {
  AdminCommandStop,
  composeAdminCommandReport,
  IAdminCommandReport,
} from '../../src/modules/admin-command/admin-command.report';
import { AdminCommandService } from '../../src/modules/admin-command/admin-command.service';
import { grantRole, ISession, PASSWORD, waitFor } from './actors';
import { IReply } from './api';
import { ITestApp } from './app';

export const RUN_BY = 'Kỹ sư trực';
export const TEMP_PASSWORD_SUBJECT = 'Finny: mật khẩu tạm';
export const CONTROL_SUBJECT = 'Finny: thông báo kiểm soát';
export const RESIGNED =
  'Người được giao đã nghỉ việc hoặc đã ghi ngày nghỉ việc. Hãy kiểm tra lại văn bản';
export const LOCKED = 'Tài khoản của người được giao đã bị khóa. Hãy kiểm tra lại văn bản';
export const SIGNER_IS_TARGET =
  'Người ký văn bản không được là người được giao. Hãy nhờ Tổng giám đốc khác ký';
export const stillHas = (code: string): string =>
  `Pháp nhân ${code} vẫn còn quản trị viên đang hoạt động. Hãy nhờ quản trị viên đó làm trên màn hình`;
export const alreadyUsed = (documentNo: string): string =>
  `Văn bản số ${documentNo} đã được dùng. Hãy kiểm tra lại văn bản`;

/**
 * What a test of the administration command does around the application of its suite: runs the
 * command as `src/admin-command.ts` does, reads the mails, and shows that a run which stops changes
 * nothing. `defaults` are the arguments of a run that goes through, read when the run starts.
 */
export const useAdminCommand = (appOf: () => ITestApp, defaults: () => IAdminCommandArguments) => {
  const mailsTo = (email: string, subject: string) =>
    appOf().outbox.filter((mail) => mail.to === email && mail.subject === subject);

  const mailedPassword = (email: string): string => {
    const mail = mailsTo(email, TEMP_PASSWORD_SUBJECT).at(-1);
    const password = /Mật khẩu tạm của bạn là (\S+),/.exec(mail?.text ?? '')?.[1];
    if (!password) {
      throw new Error(`No temporary password was mailed to ${email}`);
    }
    return password;
  };

  const settled = (): Promise<void> =>
    waitFor(
      async () =>
        (await appOf().prisma.notificationOutbox.count({ where: { status: 'PENDING' } })) === 0,
    );

  /** The mails and notices of what a test sets up are not what it looks at. */
  const forgetMails = async (): Promise<void> => {
    await settled();
    await appOf().prisma.notificationOutbox.deleteMany();
    appOf().outbox.length = 0;
  };

  /** What the terminal of the runner shows, and the exit code. */
  const run = async (over: Partial<IAdminCommandArguments> = {}): Promise<IAdminCommandReport> => {
    try {
      return composeAdminCommandReport(
        await appOf()
          .get(AdminCommandService)
          .run({ ...defaults(), ...over }),
      );
    } catch (error) {
      if (error instanceof AdminCommandStop) {
        return { lines: error.lines, exitCode: 1 };
      }
      throw error;
    }
  };

  /** Everything a run may change. */
  const readAll = async () => {
    const { prisma, outbox } = appOf();
    return {
      users: await prisma.user.findMany({ orderBy: { id: 'asc' } }),
      roles: await prisma.userCompanyRole.findMany({
        orderBy: [{ userId: 'asc' }, { companyId: 'asc' }, { role: 'asc' }],
      }),
      openSessions: await prisma.session.findMany({
        where: { endedAt: null },
        orderBy: { id: 'asc' },
        select: { id: true },
      }),
      lines: await prisma.auditLog.count(),
      notices: await prisma.notificationOutbox.count(),
      runs: await prisma.adminCommandRun.count(),
      counters: await prisma.loginFailureCounter.findMany({ orderBy: { emailHash: 'asc' } }),
      mails: outbox.length,
    };
  };

  const expectStop = async (
    over: Partial<IAdminCommandArguments>,
    lines: unknown[],
  ): Promise<void> => {
    const before = await readAll();
    expect(await run(over)).toEqual({ lines, exitCode: 1 });
    expect(await readAll()).toEqual(before);
  };

  const reload = (user: User) => appOf().prisma.user.findUniqueOrThrow({ where: { id: user.id } });

  /** A button of the detail page of a user, as an administrator presses it. */
  const act = (session: ISession, user: User, action: string): Promise<IReply> =>
    appOf().api.post(`/users/${user.id}/${action}`, { ...session, confirmPassword: PASSWORD });

  const makeAdministrator = async (user: User, companyIds: string[]): Promise<void> => {
    for (const companyId of companyIds) {
      await grantRole(appOf(), user.id, companyId, CompanyRole.COMPANY_ADMIN);
    }
  };

  return {
    run,
    expectStop,
    readAll,
    mailsTo,
    mailedPassword,
    settled,
    forgetMails,
    reload,
    act,
    makeAdministrator,
  };
};
