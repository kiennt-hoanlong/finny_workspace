import { EAuditSource, ECompanyStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { EAdminCommandJob, TAdminCommandJob } from '../../common/rules/admin-command-job';
import { columnOfCalendarDate, formatDay } from '../../common/rules/calendar';
import { displayCompanyName } from '../../common/rules/company-name';
import { isUniqueViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LoginFailureWindowService } from '../auth/login-failure-window.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { TemporaryPasswordMailService } from '../users/temporary-password-mail.service';
import { UserRecoveryService } from '../users/user-recovery.service';
import {
  IAdminCommandResult,
  INewcomerSubject,
  TAdminCommandJobHandler,
} from './admin-command-job';
import { IAdminCommand, IAdminCommandArguments, parseAdminCommand } from './admin-command.input';
import { ADMIN_COMMAND_TEXT, AdminCommandStop, IAdminCommandOutcome } from './admin-command.report';
import { composeDocumentKey, findPeopleClash, INamedCompany } from './admin-command.rules';
import { AssignCeoJobService } from './assign-ceo-job.service';
import { GrantAdminJobService } from './grant-admin-job.service';
import { ReissuePasswordJobService } from './reissue-password-job.service';
import { UnlockJobService } from './unlock-job.service';

type TSave = (
  tx: Prisma.TransactionClient,
  subject: INewcomerSubject,
) => Promise<IAdminCommandResult>;

interface ISavedCommand {
  companies: INamedCompany[];
  result: IAdminCommandResult;
  /** To the directors. */
  controlNoticeIds: string[];
}

/** The number of the document is taken: the unique index of `admin_command_runs` says so. */
const isDocumentTaken = (error: unknown): boolean =>
  uniqueViolationFields(error).some((field) => field.includes('documentKey'));

/**
 * The administration command of FIN-01 QT-48, run by the development team outside of the screens
 * under a paper document of a general director (Bảng 3.4, sequence diagram 20). This is what every
 * job shares: what was typed, who may run it (3b), one document for one run (3c), the companies
 * (3f), the audit lines, the notice to the directors, the mails. What a job does is in its handler.
 */
@Injectable()
export class AdminCommandService {
  private readonly jobs: Readonly<Record<TAdminCommandJob, TAdminCommandJobHandler>>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly recovery: UserRecoveryService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly failureWindow: LoginFailureWindowService,
    private readonly passwordMail: TemporaryPasswordMailService,
    unlock: UnlockJobService,
    reissuePassword: ReissuePasswordJobService,
    grantAdmin: GrantAdminJobService,
    assignCeo: AssignCeoJobService,
  ) {
    this.jobs = {
      [EAdminCommandJob.Unlock]: unlock,
      [EAdminCommandJob.ReissuePassword]: reissuePassword,
      [EAdminCommandJob.GrantAdmin]: grantAdmin,
      [EAdminCommandJob.AssignCeo]: assignCeo,
    };
  }

  /** Throws `AdminCommandStop` when it stops: then nothing changed and the document is unused. */
  async run(typed: IAdminCommandArguments): Promise<IAdminCommandOutcome> {
    const command = parseAdminCommand(typed);
    const save = await this.prepare(command);
    const { companies, result, controlNoticeIds } = await this.save(command, save);
    const { account, clearedEmails, password, noticeIds } = result;
    if (clearedEmails.length > 0) {
      await this.failureWindow.forget(clearedEmails);
    }
    const isMailed =
      password === null ||
      (await this.passwordMail.send({
        userId: account.id,
        email: account.email,
        password: password.password,
        validUntil: password.validUntil,
      }));
    return {
      job: command.job,
      accountName: account.name,
      email: account.email,
      companyNames: companies.map(({ name }) => name),
      documentNo: command.documentNo,
      isMailed,
      failedNotices: await this.deliver(controlNoticeIds),
      failedOtherNotices: await this.deliver(noticeIds),
    };
  }

  /** How many did not leave. Awaited: the command ends right after this, and with it any retry. */
  private async deliver(noticeIds: string[]): Promise<number> {
    const sent = await Promise.all(noticeIds.map((id) => this.notifications.deliver(id)));
    return sent.filter((isSent) => !isSent).length;
  }

  /** The job, with what it needs made ready; one that adds no account stops when there is none. */
  private async prepare({ job, email }: IAdminCommand): Promise<TSave> {
    const handler = this.jobs[job];
    if (handler.canAddAccount) {
      return handler.prepare();
    }
    const save = await handler.prepare();
    return (tx, { account, ...subject }) => {
      if (!account) {
        throw new AdminCommandStop([ADMIN_COMMAND_TEXT.noAccount(email)]);
      }
      return save(tx, { ...subject, account });
    };
  }

  /**
   * One serializable transaction: the rules rest on several rows (3d to 3f), and a run that stops
   * or fails must leave its document unused (QT-48b c).
   */
  private async save(command: IAdminCommand, save: TSave, isAgain = false): Promise<ISavedCommand> {
    try {
      return await this.prisma.serializable(async (tx) => {
        const subject = await this.check(tx, command);
        const result = await save(tx, subject);
        const { companies } = subject;
        await this.useDocument(tx, command, result.account.id, companies);
        const controlNoticeIds = await this.recordNotices(tx, command, result.account, companies);
        const { runBy, documentNo, documentDate } = command;
        const context = composeSystemAuditContext(
          EAuditSource.AdminCommand,
          // FIN-21 dòng 3a.
          `${runBy}, văn bản ${documentNo} ngày ${formatDay(documentDate)}`,
        );
        for (const entry of result.auditEntries) {
          await this.auditLog.record(tx, context, entry);
        }
        return { companies, result, controlNoticeIds };
      });
    } catch (error) {
      if (isDocumentTaken(error)) {
        throw new AdminCommandStop([ADMIN_COMMAND_TEXT.documentUsed(command.documentNo)]);
      }
      if (isUniqueViolation(error) && !isAgain) {
        // The same account or role was saved elsewhere meanwhile: the rules, read again, say so.
        return this.save(command, save, true);
      }
      throw error;
    }
  }

  /** What every job shares of 3a, 3b, 3c and the companies of 3f, one group after the other. */
  private async check(
    tx: Prisma.TransactionClient,
    command: IAdminCommand,
  ): Promise<INewcomerSubject> {
    const account = await this.recovery.findAccount(tx, command.email);
    const name = account?.name ?? command.name;
    if (name === null) {
      throw new AdminCommandStop([
        this.jobs[command.job].canAddAccount
          ? ADMIN_COMMAND_TEXT.missing('họ tên người được giao')
          : ADMIN_COMMAND_TEXT.noAccount(command.email),
      ]);
    }
    const clash = findPeopleClash(command, name);
    if (clash.length > 0) {
      throw new AdminCommandStop(clash);
    }
    const used = await tx.adminCommandRun.count({
      where: { documentKey: composeDocumentKey(command.documentNo) },
    });
    if (used > 0) {
      throw new AdminCommandStop([ADMIN_COMMAND_TEXT.documentUsed(command.documentNo)]);
    }
    const byCode = await this.findCompanies(tx, [
      ...command.companyCodes,
      ...command.removals.map(({ companyCode }) => companyCode),
    ]);
    const pick = (code: string): INamedCompany[] => {
      const company = byCode.get(code);
      return company ? [company] : [];
    };
    return {
      command,
      account,
      companies: command.companyCodes.flatMap(pick),
      removals: command.removals.flatMap(({ companyCode, role }) =>
        pick(companyCode).map((company) => ({ company, role })),
      ),
    };
  }

  /** By code; stops on those Finny does not know. */
  private async findCompanies(
    tx: Prisma.TransactionClient,
    codes: string[],
  ): Promise<Map<string, INamedCompany>> {
    const found = await tx.company.findMany({
      where: { code: { in: codes } },
      select: {
        id: true,
        code: true,
        name: true,
        shortName: true,
        status: true,
        chiefAccountantId: true,
      },
    });
    const byCode = new Map(
      found.map(({ id, code, status, chiefAccountantId, ...names }) => [
        code,
        {
          id,
          code,
          name: displayCompanyName(names),
          isActive: status === ECompanyStatus.Active,
          chiefAccountantId,
        },
      ]),
    );
    const unknown = [...new Set(codes)].filter((code) => !byCode.has(code));
    if (unknown.length > 0) {
      throw new AdminCommandStop(unknown.map(ADMIN_COMMAND_TEXT.unknownCompany));
    }
    return byCode;
  }

  private async useDocument(
    tx: Prisma.TransactionClient,
    command: IAdminCommand,
    targetUserId: string,
    companies: INamedCompany[],
  ): Promise<void> {
    await tx.adminCommandRun.create({
      data: {
        documentNo: command.documentNo,
        documentKey: composeDocumentKey(command.documentNo),
        documentDate: columnOfCalendarDate(command.documentDate),
        signedBy: command.signedBy,
        runBy: command.runBy,
        job: command.job,
        targetUserId,
        companyIds: companies.map(({ id }) => id),
      },
    });
  }

  private async recordNotices(
    tx: Prisma.TransactionClient,
    command: IAdminCommand,
    account: IAdminCommandResult['account'],
    companies: INamedCompany[],
  ): Promise<string[]> {
    const recipients = await this.controlRecipients.findForAdminCommand(tx, account.id);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.AdminCommandControl,
      payload: {
        job: command.job,
        runBy: command.runBy,
        accountName: account.name,
        companyNames: companies.map(({ name }) => name),
        documentNo: command.documentNo,
        documentDate: command.documentDate,
        at: new Date().toISOString(),
      },
    });
  }
}
