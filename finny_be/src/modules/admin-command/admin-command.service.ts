import { EAuditSource } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { EAdminCommandJob, TAdminCommandJob } from '../../common/rules/admin-command-job';
import { columnOfCalendarDate, formatDay } from '../../common/rules/calendar';
import { displayCompanyName } from '../../common/rules/company-name';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { UserRecoveryService } from '../users/user-recovery.service';
import {
  IAdminCommandJob,
  IAdminCommandSubject,
  IAdminCommandWork,
  IJobChange,
} from './admin-command-job';
import { IAdminCommand, IAdminCommandArguments, parseAdminCommand } from './admin-command.input';
import { ADMIN_COMMAND_TEXT, AdminCommandStop, IAdminCommandOutcome } from './admin-command.report';
import { composeDocumentKey, findPeopleClash, INamedCompany } from './admin-command.rules';
import { AssignCeoJobService } from './assign-ceo-job.service';
import { ReissuePasswordJobService } from './reissue-password-job.service';
import { UnlockJobService } from './unlock-job.service';

interface ISavedCommand {
  subject: IAdminCommandSubject;
  noticeIds: string[];
}

/** The number of the document is taken: the unique index of `admin_command_runs` says so. */
const isDocumentTaken = (error: unknown): boolean =>
  uniqueViolationFields(error).some((field) => field.includes('documentKey'));

/**
 * The administration command of FIN-01 QT-48, run by the development team outside of the screens
 * under a paper document of a general director (Bảng 3.4, sequence diagram 20). This is what every
 * job shares: what was typed, who may run it (3b), one document for one run (3c), the companies
 * (3f), the audit line, the notice to the directors. What a job does is in its `IAdminCommandJob`.
 */
@Injectable()
export class AdminCommandService {
  private readonly jobs: Readonly<Record<TAdminCommandJob, IAdminCommandJob>>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly recovery: UserRecoveryService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    unlock: UnlockJobService,
    reissuePassword: ReissuePasswordJobService,
    assignCeo: AssignCeoJobService,
  ) {
    this.jobs = {
      [EAdminCommandJob.Unlock]: unlock,
      [EAdminCommandJob.ReissuePassword]: reissuePassword,
      [EAdminCommandJob.AssignCeo]: assignCeo,
    };
  }

  /** Throws `AdminCommandStop` when it stops: then nothing changed and the document is unused. */
  async run(typed: IAdminCommandArguments): Promise<IAdminCommandOutcome> {
    const command = parseAdminCommand(typed);
    const work = await this.jobs[command.job].prepare();
    const { subject, noticeIds } = await this.save(command, work);
    const { sentence, isComplete } = await work.finish(subject);
    // Awaited, not dispatched: the command ends right after this, and with it any retry.
    const sent = await Promise.all(noticeIds.map((id) => this.notifications.deliver(id)));
    return { sentence, isComplete, failedNotices: sent.filter((isSent) => !isSent).length };
  }

  /**
   * One serializable transaction: the rules rest on several rows (3d, 3f), and a run that stops or
   * fails must leave its document unused (QT-48b c).
   */
  private async save(command: IAdminCommand, work: IAdminCommandWork): Promise<ISavedCommand> {
    try {
      return await this.prisma.serializable(async (tx) => {
        const subject = await this.check(tx, command);
        const change = await work.save(tx, subject);
        await this.useDocument(tx, subject);
        const noticeIds = await this.recordNotices(tx, subject, change);
        const { runBy, documentNo, documentDate } = command;
        const context = composeSystemAuditContext(
          EAuditSource.AdminCommand,
          // FIN-21 dòng 3a.
          `${runBy}, văn bản ${documentNo} ngày ${formatDay(documentDate)}`,
        );
        for (const entry of change.entries) {
          await this.auditLog.record(tx, context, entry);
        }
        return { subject, noticeIds };
      });
    } catch (error) {
      if (isDocumentTaken(error)) {
        throw new AdminCommandStop([ADMIN_COMMAND_TEXT.documentUsed(command.documentNo)]);
      }
      throw error;
    }
  }

  /** 3b, 3c and the companies of 3f, one group after the other. */
  private async check(
    tx: Prisma.TransactionClient,
    command: IAdminCommand,
  ): Promise<IAdminCommandSubject> {
    const account = await this.recovery.findAccount(tx, command.email);
    if (!account) {
      throw new AdminCommandStop([ADMIN_COMMAND_TEXT.noAccount(command.email)]);
    }
    const clash = findPeopleClash(command, account.name);
    if (clash.length > 0) {
      throw new AdminCommandStop(clash);
    }
    const used = await tx.adminCommandRun.count({
      where: { documentKey: composeDocumentKey(command.documentNo) },
    });
    if (used > 0) {
      throw new AdminCommandStop([ADMIN_COMMAND_TEXT.documentUsed(command.documentNo)]);
    }
    return { command, account, companies: await this.findCompanies(tx, command.companyCodes) };
  }

  private async findCompanies(
    tx: Prisma.TransactionClient,
    codes: string[],
  ): Promise<INamedCompany[]> {
    const found = await tx.company.findMany({
      where: { code: { in: codes } },
      select: { id: true, code: true, name: true, shortName: true },
    });
    const byCode = new Map(found.map((company) => [company.code, company]));
    const unknown = codes.filter((code) => !byCode.has(code));
    if (unknown.length > 0) {
      throw new AdminCommandStop(unknown.map(ADMIN_COMMAND_TEXT.unknownCompany));
    }
    return codes.flatMap((code) => {
      const company = byCode.get(code);
      return company ? [{ id: company.id, code, name: displayCompanyName(company) }] : [];
    });
  }

  private async useDocument(
    tx: Prisma.TransactionClient,
    { command, account, companies }: IAdminCommandSubject,
  ): Promise<void> {
    await tx.adminCommandRun.create({
      data: {
        documentNo: command.documentNo,
        documentKey: composeDocumentKey(command.documentNo),
        documentDate: columnOfCalendarDate(command.documentDate),
        signedBy: command.signedBy,
        runBy: command.runBy,
        job: command.job,
        targetUserId: account.id,
        companyIds: companies.map(({ id }) => id),
      },
    });
  }

  /** Read once the job is saved: a new director is not told of their own role (QT-46.7 a). */
  private async recordNotices(
    tx: Prisma.TransactionClient,
    { command, account, companies }: IAdminCommandSubject,
    { roleName }: IJobChange,
  ): Promise<string[]> {
    const recipients = await this.controlRecipients.findForAdminCommand(tx, account.id);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.AdminCommandControl,
      payload: {
        job: command.job,
        ...(roleName !== undefined && { roleName }),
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
