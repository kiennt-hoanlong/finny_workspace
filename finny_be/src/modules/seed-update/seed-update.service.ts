import { EAuditSource } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ISeedUpdateOptions } from './seed-update-args';
import { ISeedUpdatePlan, ISeedUpdateStep } from './seed-update-step';
import { SEED_UPDATE_STEPS } from './seed-update.steps';

export interface ISeedUpdateStepOutcome {
  name: string;
  title: string;
  /** `FAILED`: undone whole. `NOT_RUN`: a step before it failed. */
  status: 'DONE' | 'FAILED' | 'NOT_RUN';
  /** The rows changed, or that would be when the command only looks. */
  changed: string[];
  kept: string[];
  upToDate: string[];
  missing: string[];
  error: string | null;
}

export interface ISeedUpdateOutcome extends ISeedUpdateOptions {
  steps: ISeedUpdateStepOutcome[];
}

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
  error: null,
  ...over,
});

/**
 * Brings the data the migrations seeded up to the spec, run by hand on the server
 * (`src/seed-update.ts`): never on a deploy, and no migration. Each step is one transaction with its
 * lines of the audit log; the first that fails stops the run, and what was written before it stays.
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
      const hasFailed = outcomes.some(({ status }) => status !== 'DONE');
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
      return composeOutcome(step, {
        status: 'DONE',
        changed: changes.map(({ text }) => text),
        ...others,
      });
    } catch (error) {
      return composeOutcome(step, {
        status: 'FAILED',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /** What a step reads is what it writes: a user saving the same row meanwhile makes it run again. */
  private applyStep(step: ISeedUpdateStep, runBy: string | null): Promise<ISeedUpdatePlan> {
    return this.prisma.serializable(async (tx) => {
      const plan = await step.plan(tx);
      if (runBy !== null) {
        for (const change of plan.changes) {
          await change.write(tx);
        }
        await this.auditLog.record(
          tx,
          composeSystemAuditContext(EAuditSource.Setup, runBy),
          plan.changes.map(({ entry }) => entry),
        );
      }
      return plan;
    });
  }
}
