import { EApiErrorCode, EAuditSource } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { writeBehindRowLock } from '../../database/row-lock';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ISeedUpdateOptions } from './seed-update-args';
import { ISeedUpdatePlan, ISeedUpdateStep } from './seed-update-step';
import { SEED_UPDATE_STEPS } from './seed-update.steps';

export interface ISeedUpdateStepOutcome {
  name: string;
  title: string;
  /**
   * `BLOCKED`: it may not write what it found, and wrote nothing. `FAILED`: undone whole.
   * `NOT_RUN`: a step before it failed.
   */
  status: 'DONE' | 'BLOCKED' | 'FAILED' | 'NOT_RUN';
  /** The rows changed, or that would be when the command only looks. */
  changed: string[];
  kept: string[];
  upToDate: string[];
  missing: string[];
  pending: string[];
  notes: string[];
  blocked: string[];
  error: string | null;
}

export interface ISeedUpdateOutcome extends ISeedUpdateOptions {
  steps: ISeedUpdateStepOutcome[];
}

/** The rows a step holds are the ones people save and post to: whoever waited too long gives up. */
const messageOf = (error: unknown): string => {
  if (error instanceof AppException && error.code === EApiErrorCode.LedgerBusy) {
    return 'sổ đang bận, dữ liệu bước này cần đang có người dùng quá lâu. Hãy chạy lại sau ít phút';
  }
  return error instanceof Error ? error.message : String(error);
};

const composeOutcome = (
  { name, title }: ISeedUpdateStep,
  over: Pick<ISeedUpdateStepOutcome, 'status'> & Partial<ISeedUpdateStepOutcome>,
): ISeedUpdateStepOutcome => ({
  name,
  title,
  changed: [],
  kept: [],
  upToDate: [],
  missing: [],
  pending: [],
  notes: [],
  blocked: [],
  error: null,
  ...over,
});

/**
 * Brings the data the migrations seeded up to the spec, run by hand on the server
 * (`src/seed-update.ts`): never on a deploy, and no migration. Each step is one transaction with its
 * lines of the audit log; the first that fails stops the run, and what was written before it stays.
 * One that is blocked writes nothing and stops nothing: a step after it says by itself what it lacks.
 */
@Injectable()
export class SeedUpdateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
  ) {}

  async run(
    { runBy }: ISeedUpdateOptions,
    steps: readonly ISeedUpdateStep[] = SEED_UPDATE_STEPS,
  ): Promise<ISeedUpdateOutcome> {
    const outcomes: ISeedUpdateStepOutcome[] = [];
    for (const step of steps) {
      const hasFailed = outcomes.some(({ status }) => status === 'FAILED');
      outcomes.push(
        hasFailed ? composeOutcome(step, { status: 'NOT_RUN' }) : await this.runStep(step, runBy),
      );
    }
    return { runBy, steps: outcomes };
  }

  private async runStep(
    step: ISeedUpdateStep,
    runBy: string | null,
  ): Promise<ISeedUpdateStepOutcome> {
    try {
      const { changes, ...others } = await this.applyStep(step, runBy);
      const isBlocked = others.blocked.length > 0;
      return composeOutcome(step, {
        status: isBlocked ? 'BLOCKED' : 'DONE',
        changed: isBlocked ? [] : changes.map(({ text }) => text),
        ...others,
      });
    } catch (error) {
      return composeOutcome(step, {
        status: 'FAILED',
        error: messageOf(error),
      });
    }
  }

  /** What a step reads is what it writes: a user saving the same row meanwhile makes it run again. */
  private applyStep(step: ISeedUpdateStep, runBy: string | null): Promise<ISeedUpdatePlan> {
    if (runBy === null) {
      return this.prisma.serializable((tx) =>
        step.plan(tx, { isWriting: false, readBooks: (read) => read(tx) }),
      );
    }
    return writeBehindRowLock(this.prisma, async (tx, readBooks) => {
      const plan = await step.plan(tx, { isWriting: true, readBooks });
      if (plan.blocked.length > 0) {
        return plan;
      }
      for (const change of plan.changes) {
        await change.write(tx);
      }
      await this.auditLog.record(
        tx,
        composeSystemAuditContext(EAuditSource.Setup, runBy),
        plan.changes.flatMap(({ entry }) => entry ?? []),
      );
      return plan;
    });
  }
}
