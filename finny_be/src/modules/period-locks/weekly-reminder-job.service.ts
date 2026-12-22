import {
  CATCH_UP_LAST_DAY,
  EAuditObjectType,
  ECompanyStatus,
  EControlSettingKey,
  ELockStatus,
  EPeriodLockAction,
} from '@finny/shared';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseWeeklyCron, vietnamDayString } from '../../common/jobs/daily-time';
import { ScheduledJobsService } from '../../common/jobs/scheduled-jobs.service';
import { calendarDateOf } from '../../common/rules/calendar';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlSettingValuesService } from '../control-settings/control-setting-values.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import {
  ENotificationKind,
  IFsIssueOverdueNotice,
  IPeriodLockOverdueNotice,
} from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { composeLockConditions, listUnmetForReminder } from './lock-conditions.rules';
import { IPeriodCompany, PeriodFactsService } from './period-facts.service';
import { monthOf } from './period-lock.rules';
import { PERIOD_SELECT, toDayOf } from './period-lock.view';
import { composeFsOverdue, composePeriodOverdue } from './weekly-reminder.rules';

/** Never renamed once it has run: its row in `scheduled_jobs`. */
const WEEKLY_REMINDERS = 'fin02-weekly-reminders';

/** QT-86 c: 08:15 every Monday, when the environment names nothing else. */
const MONDAY_0815 = { weekday: 1, hour: 8, minute: 15 };

const toColumn = (day: string): Date => new Date(`${day}T00:00:00Z`);

type TOverdueNotice =
  | { kind: typeof ENotificationKind.PeriodLockOverdueControl; payload: IPeriodLockOverdueNotice }
  | { kind: typeof ENotificationKind.FsIssueOverdueControl; payload: IFsIssueOverdueNotice };

/**
 * The weekly reminders of FIN-02 (QT-86 b, c, QT-87 e; Bảng 3.1 dòng 5, 6): every open period
 * past its lock deadline and every year whose statements are not filed in time are told to the
 * CEO. The run is claimed through `scheduled_jobs`, so one backend makes it, a missed one is made
 * up once, and each period and year gets one notice a week (E14). Inactive companies are skipped.
 */
@Injectable()
export class WeeklyReminderJobService implements OnModuleInit {
  private readonly logger = new Logger(WeeklyReminderJobService.name);

  constructor(
    private readonly jobs: ScheduledJobsService,
    private readonly config: ConfigService<TEnv, true>,
    private readonly prisma: PrismaService,
    private readonly facts: PeriodFactsService,
    private readonly settings: ControlSettingValuesService,
    private readonly auditLog: AuditLogService,
    private readonly recipients: ControlRecipientsService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit(): void {
    const cron = this.config.get('JOB_WEEKLY_REMINDER_CRON', { infer: true });
    this.jobs.register({
      name: WEEKLY_REMINDERS,
      at: parseWeeklyCron(cron) ?? MONDAY_0815,
      run: async (_isStopping, dueAt) => {
        const sent = await this.remind(dueAt);
        this.logger.log(`Weekly reminders of periods and statements: ${sent} notices`);
      },
    });
  }

  /** The reminders of the week due at `dueAt`, counted in days of Vietnam. Answers how many. */
  async remind(dueAt: Date): Promise<number> {
    const today = vietnamDayString(dueAt);
    const companies = await this.prisma.company.findMany({
      where: { status: ECompanyStatus.Active },
      orderBy: { code: 'asc' },
      select: { id: true },
    });
    let sent = 0;
    // One company after the other: each notice is its own small transaction.
    for (const { id } of companies) {
      const notices = await this.findOverdue(await this.facts.findCompany(this.prisma, id), today);
      for (const notice of notices) {
        sent += await this.record(id, notice);
      }
    }
    return sent;
  }

  private async findOverdue(company: IPeriodCompany, today: string): Promise<TOverdueNotice[]> {
    const reactivatedAt = await this.auditLog.findLastStatusChange(this.prisma, {
      objectType: EAuditObjectType.Company,
      objectId: company.id,
      status: ECompanyStatus.Active,
    });
    const reactivatedOn = reactivatedAt && calendarDateOf(reactivatedAt);
    const [periods, years] = await Promise.all([
      this.findOverduePeriods(company, today, reactivatedOn),
      this.findOverdueYears(company, today, reactivatedOn),
    ]);
    return [...periods, ...years];
  }

  private async findOverduePeriods(
    company: IPeriodCompany,
    today: string,
    reactivatedOn: string | null,
  ): Promise<TOverdueNotice[]> {
    const deadlineDay = await this.settings.findValue(
      this.prisma,
      company.id,
      EControlSettingKey.PeriodLockDeadlineDay,
    );
    const periods = await this.prisma.accountingPeriod.findMany({
      where: {
        companyId: company.id,
        status: ELockStatus.Open,
        endDate: { gt: toColumn(CATCH_UP_LAST_DAY), lt: toColumn(today) },
      },
      orderBy: { startDate: 'asc' },
      select: PERIOD_SELECT,
    });
    const notices: TOverdueNotice[] = [];
    for (const period of periods) {
      const lastReopen = await this.prisma.periodLockEvent.findFirst({
        where: { periodId: period.id, action: EPeriodLockAction.Reopen },
        orderBy: { occurredAt: 'desc' },
        select: { occurredAt: true },
      });
      const overdue = composePeriodOverdue({
        periodEndDate: toDayOf(period.endDate),
        deadlineDay,
        lastReopenedOn: lastReopen && calendarDateOf(lastReopen.occurredAt),
        reactivatedOn,
        today,
      });
      if (overdue) {
        const conditions = composeLockConditions(
          await this.facts.findConditionFacts(this.prisma, company, period, null),
        );
        notices.push({
          kind: ENotificationKind.PeriodLockOverdueControl,
          payload: {
            period: monthOf(toDayOf(period.startDate)),
            companyName: company.name,
            overdueDays: overdue.overdueDays,
            deadline: overdue.deadline,
            unmet: listUnmetForReminder(conditions),
          },
        });
      }
    }
    return notices;
  }

  private async findOverdueYears(
    company: IPeriodCompany,
    today: string,
    reactivatedOn: string | null,
  ): Promise<TOverdueNotice[]> {
    const days = await this.settings.findValue(
      this.prisma,
      company.id,
      EControlSettingKey.FsIssueDeadlineDays,
    );
    const years = await this.prisma.fiscalYear.findMany({
      where: {
        companyId: company.id,
        fsIssuedOn: null,
        endDate: { gt: toColumn(CATCH_UP_LAST_DAY) },
      },
      orderBy: { startDate: 'asc' },
      select: { year: true, endDate: true },
    });
    return years
      .filter(({ endDate }) =>
        composeFsOverdue({ yearEndDate: toDayOf(endDate), days, reactivatedOn, today }),
      )
      .map(({ year, endDate }) => ({
        kind: ENotificationKind.FsIssueOverdueControl,
        payload: { year, companyName: company.name, yearEndDate: toDayOf(endDate), days },
      }));
  }

  /** To the CEO of the company, or of the root while it has none (Bảng 3.1). */
  private async record(companyId: string, notice: TOverdueNotice): Promise<number> {
    const noticeIds = await this.prisma.$transaction(async (tx) => {
      const recipientIds = await this.recipients.findForCatalogueChange(tx, companyId, '');
      return this.notifications.recordForAll(tx, recipientIds, notice);
    });
    this.notifications.dispatchAll(noticeIds);
    return noticeIds.length;
  }
}
