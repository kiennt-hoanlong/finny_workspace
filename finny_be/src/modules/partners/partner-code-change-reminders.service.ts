import {
  ECompanyStatus,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyRole,
  EControlSettingKey,
  EPartnerCodeChangeDecision,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { ScheduledJobsService } from '../../common/jobs/scheduled-jobs.service';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlSettingValuesService } from '../control-settings/control-setting-values.service';
import { PartnerCodeChangeNoticesService } from './partner-code-change-notices.service';
import {
  checkCodeChangeTurn,
  decideCodeChangeReminder,
  findWaitingSince,
  findWaitingStepDeciderIds,
  ICodeChangeDeciders,
  ICodeChangeFacts,
  ICodeChangeStepState,
  ICodeChangeTurn,
  isCodeChangeStepRole,
  resolveCodeChangeSteps,
} from './partner-code-change.rules';
import { CODE_CHANGE_SELECT, toCodeChangeFacts } from './partner-code-change.view';
import { PartnerCodeChangesService } from './partner-code-changes.service';

const DAILY_REMINDERS = 'partner-code-change-reminders';

/** Never renamed once it has run: its row in `scheduled_jobs`. */
const STEP_MOVES = 'partner-code-change-step-moves';

/** How soon the deciders of a step that moved by itself are told of it (QT-24.4 c). */
export const CODE_CHANGE_MOVES_EVERY_MINUTES = 5;

const { Pending } = EPartnerCodeChangeStatus;
const { Waiting } = EPartnerCodeChangeStepStatus;

const REMINDER_SELECT = {
  ...CODE_CHANGE_SELECT,
  reminders: { select: { approverRole: true, sentAt: true } },
  turns: {
    select: { approverRole: true, companyId: true, toldAt: true },
    orderBy: { seq: 'asc' },
  },
} as const satisfies Prisma.PartnerCodeChangeSelect;

type TReminderRow = Prisma.PartnerCodeChangeGetPayload<{ select: typeof REMINDER_SELECT }>;

type TReminderOutcome = 'NONE' | 'REMINDED' | 'PASSED_ON' | 'MOVED';

/** The 08:00 run does all; the run every few minutes only tells the steps that moved. */
type TRunScope = 'REMINDERS' | 'MOVES';

export interface ICodeChangeReminderRun {
  reminded: number;
  passedOn: number;
  /** Steps that moved by themselves, told to their new deciders (QT-24.2 b, e). */
  moved: number;
}

/** What a run did with one request, and the notices to send once its transaction is saved. */
interface IReminderDone {
  outcome: TReminderOutcome;
  noticeIds: string[];
}

const NOTHING_DONE: IReminderDone = { outcome: 'NONE', noticeIds: [] };

/** Where a request stands now, as one transaction of the run read it. */
interface IStepsNow {
  facts: ICodeChangeFacts;
  steps: ICodeChangeStepState[];
  deciders: ICodeChangeDeciders;
}

/** A CHECK constraint keeps the turns to the roles of the steps. */
const toTurns = (row: TReminderRow): ICodeChangeTurn[] =>
  row.turns.flatMap(({ approverRole, companyId, toldAt }) =>
    isCodeChangeStepRole(approverRole) ? [{ role: approverRole, companyId, toldAt }] : [],
  );

/**
 * When the step that waits came up, for a request whose turns were not kept: the chief accountant
 * step when the request was sent; the CEO step when the chief accountant approved, when that step
 * passed on, or, with that step skipped from the start, when the request was sent.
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
 * The steps follow who holds the roles now, so a step also moves by itself: a chief accountant
 * locked, a director who left (QT-24.2 b, e). Every step told to its deciders is kept as a turn;
 * a run that finds another step waiting than the one told last tells the new deciders and logs the
 * move, then reminds from that day on. Between the 08:00 runs, a run every 5 minutes looks for
 * such moves only, so the new deciders hear of a move within minutes (QT-24.4 c). A step decided
 * before the run that follows its move is not logged as moved: its decision is, and the request
 * page shows the step skipped.
 *
 * Each request is handled in a transaction of its own that records the reminder, the step passed
 * on or the move, with its notices: a run stopped half way leaves every request either done or not
 * touched, and the run made up later does the rest. The indexes on the numbers of the reminders
 * and of the turns keep two runs from sending one twice.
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
    private readonly settings: ControlSettingValuesService,
  ) {}

  onModuleInit(): void {
    this.jobs.register({
      name: DAILY_REMINDERS,
      at: { hour: 8, minute: 0 },
      run: async (isStopping) => {
        const { reminded, passedOn, moved } = await this.remindAll(new Date(), isStopping);
        this.logger.log(
          `Code change reminders: ${reminded} requests reminded, ${passedOn} passed on, ` +
            `${moved} moved`,
        );
      },
    });
    this.jobs.register({
      name: STEP_MOVES,
      at: { everyMinutes: CODE_CHANGE_MOVES_EVERY_MINUTES },
      run: async (isStopping) => {
        const { moved } = await this.tellMoves(new Date(), isStopping);
        if (moved > 0) {
          this.logger.log(`Code change steps: ${moved} moved`);
        }
      },
    });
  }

  /** The 08:00 run: the moves told, the reminders due sent, the steps reminded twice passed on. */
  remindAll(now: Date, isStopping: () => boolean = () => false): Promise<ICodeChangeReminderRun> {
    return this.runAll(now, isStopping, 'REMINDERS');
  }

  /** The run every few minutes: the steps that moved by themselves, told and logged; nothing else. */
  tellMoves(now: Date, isStopping: () => boolean = () => false): Promise<ICodeChangeReminderRun> {
    return this.runAll(now, isStopping, 'MOVES');
  }

  private async runAll(
    now: Date,
    isStopping: () => boolean,
    scope: TRunScope,
  ): Promise<ICodeChangeReminderRun> {
    const waiting = await this.prisma.partnerCodeChange.findMany({
      where: { status: Pending, approverCompany: { status: ECompanyStatus.Active } },
      select: { id: true },
      orderBy: { submittedAt: 'asc' },
    });
    const run: ICodeChangeReminderRun = { reminded: 0, passedOn: 0, moved: 0 };
    for (const { id } of waiting) {
      if (isStopping()) {
        break;
      }
      const outcome = await this.remindOne(id, now, scope).catch(
        (error: unknown): TReminderOutcome => {
          // One request that cannot be handled keeps none of the others from their reminder.
          this.logger.error(`Code change request ${id} could not be reminded`, error);
          return 'NONE';
        },
      );
      if (outcome === 'REMINDED') {
        run.reminded += 1;
      } else if (outcome === 'PASSED_ON') {
        run.passedOn += 1;
      } else if (outcome === 'MOVED') {
        run.moved += 1;
      }
    }
    return run;
  }

  private async remindOne(id: string, now: Date, scope: TRunScope): Promise<TReminderOutcome> {
    let done: IReminderDone;
    try {
      done = await this.prisma.serializable(async (tx) => {
        const row = await tx.partnerCodeChange.findUnique({
          where: { id },
          select: REMINDER_SELECT,
        });
        // Decided, withdrawn, or its company stopped since the list was read.
        if (
          !row ||
          row.status !== Pending ||
          row.approverCompany.status !== ECompanyStatus.Active
        ) {
          return NOTHING_DONE;
        }
        const { deciders } = await this.changes.loadDeciders(tx);
        const facts = toCodeChangeFacts(row);
        const steps = resolveCodeChangeSteps(facts, deciders);
        const waiting = steps.find(({ status }) => status === Waiting);
        if (!waiting) {
          return NOTHING_DONE;
        }
        const turns = toTurns(row);
        const lastTold = turns.at(-1) ?? null;
        const check = checkCodeChangeTurn(lastTold, steps);
        if (check === 'MOVED' && lastTold !== null) {
          return this.tellMove(tx, row, { facts, steps, deciders }, lastTold, now);
        }
        if (check === 'KEEP') {
          const kept = { role: waiting.role, companyId: waiting.companyId };
          const toldAt = waitingSinceOf(row, waiting.role);
          await this.notices.recordTurn(tx, row, { ...kept, toldAt }, []);
          turns.push({ ...kept, toldAt });
        }
        return scope === 'REMINDERS'
          ? this.remindStep(tx, row, { facts, steps, deciders }, turns, now)
          : NOTHING_DONE;
      });
    } catch (error) {
      // Another run sent this reminder, or told this move, first.
      if (isUniqueViolation(error)) {
        return 'NONE';
      }
      throw error;
    }
    this.notices.dispatch(done.noticeIds);
    return done.outcome;
  }

  /** The reminder of the step that waits when it is due, or the chief accountant step passed on. */
  private async remindStep(
    tx: Prisma.TransactionClient,
    row: TReminderRow,
    { facts, steps, deciders }: IStepsNow,
    turns: readonly ICodeChangeTurn[],
    now: Date,
  ): Promise<IReminderDone> {
    const waiting = steps.find(({ status }) => status === Waiting);
    const deciderIds = findWaitingStepDeciderIds(facts, steps, deciders);
    // Nobody to remind, no reminder counted: the first run after somebody takes the role reminds
    // them, of all the days the step has waited (QT-24.2 b, QT-24.4 d).
    if (!waiting || deciderIds.length === 0) {
      return NOTHING_DONE;
    }
    const waitingSince = findWaitingSince(turns, waiting.role) ?? waitingSinceOf(row, waiting.role);
    const sent = row.reminders.filter(({ approverRole }) => approverRole === waiting.role);
    const action = decideCodeChangeReminder({
      role: waiting.role,
      waitingSince,
      remindersSent: sent.length,
      // A reminder from before the step moved away and back starts no count of days.
      lastRemindedAt: latestOf(
        sent.flatMap(({ sentAt }) => (sentAt >= waitingSince ? [sentAt] : [])),
      ),
      // QT-24.4 b: "Số ngày nhắc lại" of the request's company (FIN-02 Bảng 4.7e dòng 2).
      everyDays: await this.settings.findValue(
        tx,
        row.approverCompanyId,
        EControlSettingKey.ReminderIntervalDays,
      ),
      now,
    });
    if (action.kind === 'NONE') {
      return NOTHING_DONE;
    }
    if (action.kind === 'REMIND') {
      await tx.partnerCodeChangeReminder.create({
        data: {
          changeId: row.id,
          approverRole: waiting.role,
          seq: action.seq,
          waitedDays: action.waitedDays,
          sentAt: now,
        },
      });
      const noticeIds = await this.notices.recordReminder(tx, row, deciderIds, action.waitedDays);
      return { outcome: 'REMINDED', noticeIds };
    }
    await tx.partnerCodeChange.update({
      where: { id: row.id },
      data: { chiefAccountantPassedAt: now },
    });
    // QT-24.2 e: logged, for the report of exceptions.
    await this.auditLog.record(tx, composeSystemAuditContext(EAuditSource.Schedule), {
      action: EAuditAction.Update,
      objectType: EAuditObjectType.PartnerCodeChange,
      module: EAuditModule.Fin03,
      objectId: row.id,
      companyId: row.approverCompanyId,
      before: { chiefAccountantPassedAt: null },
      after: {
        chiefAccountantPassedAt: now.toISOString(),
        skipReason: EPartnerCodeChangeSkipReason.RemindedTwice,
      },
    });
    const passed: ICodeChangeFacts = { ...facts, isChiefAccountantPassedOn: true };
    const noticeIds = await this.changes.tellWaitingStep(tx, row, passed, deciders, now);
    return { outcome: 'PASSED_ON', noticeIds };
  }

  /**
   * QT-24.2 b, e: the step waits elsewhere than where its deciders were told it did, because who
   * holds its role changed. The move is logged, for the report of exceptions (QT-32 e), and the
   * deciders of the step now are told it is their turn (QT-24.4 c, UC 4.10 5c).
   */
  private async tellMove(
    tx: Prisma.TransactionClient,
    row: TReminderRow,
    { facts, steps, deciders }: IStepsNow,
    lastTold: ICodeChangeTurn,
    now: Date,
  ): Promise<IReminderDone> {
    const waiting = steps.find(({ status }) => status === Waiting);
    const chiefAccountantStep = steps.find(({ role }) => role === ECompanyRole.ChiefAccountant);
    const isPassedOn =
      lastTold.role === ECompanyRole.ChiefAccountant && waiting?.role === ECompanyRole.Ceo;
    await this.auditLog.record(tx, composeSystemAuditContext(EAuditSource.Schedule), {
      action: EAuditAction.Update,
      objectType: EAuditObjectType.PartnerCodeChange,
      module: EAuditModule.Fin03,
      objectId: row.id,
      companyId: row.approverCompanyId,
      before: { waitingRole: lastTold.role, waitingCompanyId: lastTold.companyId },
      after: {
        waitingRole: waiting?.role ?? null,
        waitingCompanyId: waiting?.companyId ?? null,
        // Why the chief accountant step waits no more, when it passed to the CEO step.
        skipReason: isPassedOn ? (chiefAccountantStep?.skipReason ?? null) : null,
      },
    });
    const noticeIds = await this.changes.tellWaitingStep(tx, row, facts, deciders, now);
    return { outcome: 'MOVED', noticeIds };
  }
}
