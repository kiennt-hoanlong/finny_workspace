import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyRole,
  EPartnerCodeChangeDecision,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CompanyStatus, Prisma } from '@prisma/client';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { ScheduledJobsService } from '../../common/jobs/scheduled-jobs.service';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { PartnerCodeChangeNoticesService } from './partner-code-change-notices.service';
import {
  decideCodeChangeReminder,
  findWaitingStepDeciderIds,
  ICodeChangeFacts,
  resolveCodeChangeSteps,
} from './partner-code-change.rules';
import { CODE_CHANGE_SELECT, toCodeChangeFacts } from './partner-code-change.view';
import { PartnerCodeChangesService } from './partner-code-changes.service';

const DAILY_REMINDERS = 'partner-code-change-reminders';

/** "Số ngày nhắc lại" of Hoàn Long, until FIN-02 lets it be set (QT-24.4 b). */
export const CODE_CHANGE_REMIND_EVERY_DAYS = 5;

const { Pending } = EPartnerCodeChangeStatus;
const { Waiting, Skipped } = EPartnerCodeChangeStepStatus;

const REMINDER_SELECT = {
  ...CODE_CHANGE_SELECT,
  reminders: { select: { approverRole: true, sentAt: true } },
} as const satisfies Prisma.PartnerCodeChangeSelect;

type TReminderRow = Prisma.PartnerCodeChangeGetPayload<{ select: typeof REMINDER_SELECT }>;

type TReminderOutcome = 'NONE' | 'REMINDED' | 'PASSED_ON';

export interface ICodeChangeReminderRun {
  reminded: number;
  passedOn: number;
}

/**
 * When the step that waits came up: the chief accountant step when the request was sent; the CEO
 * step when the chief accountant approved, when that step passed on, or, with that step skipped
 * from the start, when the request was sent.
 */
const waitingSinceOf = (row: TReminderRow, role: TPartnerCodeChangeStepRole): Date => {
  if (role === ECompanyRole.ChiefAccountant) {
    return row.submittedAt;
  }
  const approved = row.approvals.find(
    ({ approverRole, decision }) =>
      approverRole === ECompanyRole.ChiefAccountant &&
      decision === EPartnerCodeChangeDecision.Approved,
  );
  return approved?.decidedAt ?? row.chiefAccountantPassedAt ?? row.submittedAt;
};

const latestOf = (moments: readonly Date[]): Date | null =>
  moments.reduce<Date | null>(
    (latest, moment) => (latest === null || moment > latest ? moment : latest),
    null,
  );

/**
 * QT-24.4 a, d and QT-24.2 e, at 08:00 each day (the system jobs of FIN-03): reminds those who
 * may decide a step that has waited "Số ngày nhắc lại" days, and passes the chief accountant step
 * to the CEO step after two reminders nobody answered. Requests of an inactive company wait
 * without reminders (QT-24.2 g).
 *
 * Each request is handled in a transaction of its own that records the reminder, or the step
 * passed on, with its notices: a run stopped half way leaves every request either done or not
 * touched, and the run made up later does the rest. The index on the reminder's number keeps two
 * runs from sending one reminder twice.
 */
@Injectable()
export class PartnerCodeChangeRemindersService implements OnModuleInit {
  private readonly logger = new Logger(PartnerCodeChangeRemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: ScheduledJobsService,
    private readonly changes: PartnerCodeChangesService,
    private readonly notices: PartnerCodeChangeNoticesService,
    private readonly auditLog: AuditLogService,
  ) {}

  onModuleInit(): void {
    this.jobs.register({
      name: DAILY_REMINDERS,
      at: { hour: 8, minute: 0 },
      run: async (isStopping) => {
        const { reminded, passedOn } = await this.remindAll(new Date(), isStopping);
        this.logger.log(
          `Code change reminders: ${reminded} requests reminded, ${passedOn} passed on`,
        );
      },
    });
  }

  async remindAll(
    now: Date,
    isStopping: () => boolean = () => false,
  ): Promise<ICodeChangeReminderRun> {
    const waiting = await this.prisma.partnerCodeChange.findMany({
      where: { status: Pending, approverCompany: { status: CompanyStatus.ACTIVE } },
      select: { id: true },
      orderBy: { submittedAt: 'asc' },
    });
    const run: ICodeChangeReminderRun = { reminded: 0, passedOn: 0 };
    for (const { id } of waiting) {
      if (isStopping()) {
        break;
      }
      const outcome = await this.remindOne(id, now).catch((error: unknown): TReminderOutcome => {
        // One request that cannot be handled keeps none of the others from their reminder.
        this.logger.error(`Code change request ${id} could not be reminded`, error);
        return 'NONE';
      });
      if (outcome === 'REMINDED') {
        run.reminded += 1;
      } else if (outcome === 'PASSED_ON') {
        run.passedOn += 1;
      }
    }
    return run;
  }

  private async remindOne(id: string, now: Date): Promise<TReminderOutcome> {
    let done: { outcome: TReminderOutcome; noticeIds: string[] };
    try {
      done = await this.prisma.serializable(async (tx) => {
        const row = await tx.partnerCodeChange.findUnique({
          where: { id },
          select: REMINDER_SELECT,
        });
        // Decided, withdrawn, or its company stopped since the list was read.
        if (!row || row.status !== Pending || row.approverCompany.status !== CompanyStatus.ACTIVE) {
          return { outcome: 'NONE', noticeIds: [] };
        }
        const { deciders } = await this.changes.loadDeciders(tx);
        const facts = toCodeChangeFacts(row);
        const steps = resolveCodeChangeSteps(facts, deciders);
        const waiting = steps.find(({ status }) => status === Waiting);
        if (!waiting) {
          return { outcome: 'NONE', noticeIds: [] };
        }
        const sent = row.reminders.filter(({ approverRole }) => approverRole === waiting.role);
        const ceoStep = steps.find(({ role }) => role === ECompanyRole.Ceo);
        const action = decideCodeChangeReminder({
          canPassOn: waiting.role === ECompanyRole.ChiefAccountant && ceoStep?.status !== Skipped,
          waitingSince: waitingSinceOf(row, waiting.role),
          remindersSent: sent.length,
          lastRemindedAt: latestOf(sent.map(({ sentAt }) => sentAt)),
          everyDays: CODE_CHANGE_REMIND_EVERY_DAYS,
          now,
        });
        if (action.kind === 'NONE') {
          return { outcome: 'NONE', noticeIds: [] };
        }
        if (action.kind === 'REMIND') {
          await tx.partnerCodeChangeReminder.create({
            data: {
              changeId: id,
              approverRole: waiting.role,
              seq: action.seq,
              waitedDays: action.waitedDays,
              sentAt: now,
            },
          });
          const noticeIds = await this.notices.recordReminder(
            tx,
            row,
            findWaitingStepDeciderIds(facts, steps, deciders),
            action.waitedDays,
          );
          return { outcome: 'REMINDED', noticeIds };
        }
        await tx.partnerCodeChange.update({
          where: { id },
          data: { chiefAccountantPassedAt: now },
        });
        // QT-24.2 e: logged, for the report of exceptions.
        await this.auditLog.record(tx, composeSystemAuditContext(EAuditSource.Schedule), {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.PartnerCodeChange,
          module: EAuditModule.Fin03,
          objectId: id,
          companyId: row.approverCompanyId,
          before: { chiefAccountantPassedAt: null },
          after: {
            chiefAccountantPassedAt: now.toISOString(),
            skipReason: EPartnerCodeChangeSkipReason.RemindedTwice,
          },
        });
        const passed: ICodeChangeFacts = { ...facts, isChiefAccountantPassedOn: true };
        const noticeIds = await this.notices.recordTurn(
          tx,
          row,
          findWaitingStepDeciderIds(passed, resolveCodeChangeSteps(passed, deciders), deciders),
        );
        return { outcome: 'PASSED_ON', noticeIds };
      });
    } catch (error) {
      // Another run sent this reminder first.
      if (isUniqueViolation(error)) {
        return 'NONE';
      }
      throw error;
    }
    this.notices.dispatch(done.noticeIds);
    return done.outcome;
  }
}
