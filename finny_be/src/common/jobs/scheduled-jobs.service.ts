import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { lastDueTimeOf, TJobTime } from './daily-time';

/** A job the system runs on its own ("Hệ thống tự làm"): once a day, or every few minutes. */
export interface IScheduledJob {
  /** Its row in `scheduled_jobs`: never renamed once it has run. */
  name: string;
  /** A time of day in Vietnam, or how many minutes apart its runs are. */
  at: TJobTime;
  /**
   * Stops early, leaving nothing half written, once `isStopping` answers true. `dueAt` is when the
   * run was due: a run made up later still works for that moment.
   */
  run(isStopping: () => boolean, dueAt: Date): Promise<void>;
}

/** How often the jobs due are looked for. */
const TICK_MS = 60_000;

/** A run not finished this long after it started is taken as lost with its process, and redone. */
const LOST_AFTER_MS = 60 * 60 * 1000;

/**
 * Runs the jobs due daily or every few minutes. A run missed while the system was down is made up
 * as soon as it starts again, and of several backends sharing the database only one makes each
 * run: a run is claimed by a conditional update of the job's row, which one backend wins. A run
 * that fails, or stops with its process, is made again an hour later, or at the job's next run if
 * that comes first.
 */
@Injectable()
export class ScheduledJobsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ScheduledJobsService.name);

  private readonly jobs: IScheduledJob[] = [];

  private readonly isEnabled: boolean;

  private timer: NodeJS.Timeout | undefined;

  private pass: Promise<void> = Promise.resolve();

  private isRunning = false;

  private isStopping = false;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<TEnv, true>,
  ) {
    this.isEnabled = config.get('SCHEDULED_JOBS_ENABLED', { infer: true });
  }

  /** Called by the module that owns the job, as it starts. */
  register(job: IScheduledJob): void {
    this.jobs.push(job);
  }

  onApplicationBootstrap(): void {
    if (!this.isEnabled) {
      return;
    }
    this.tick();
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.timer.unref();
  }

  /** Waits for the job running: it stops at its next safe point. */
  async onModuleDestroy(): Promise<void> {
    this.isStopping = true;
    clearInterval(this.timer);
    await this.pass;
  }

  /** One pass at a time: a tick that comes while a long job runs is skipped. */
  private tick(): void {
    if (this.isRunning || this.isStopping) {
      return;
    }
    this.isRunning = true;
    this.pass = this.runDueJobs().finally(() => {
      this.isRunning = false;
    });
  }

  /**
   * One pass over the jobs: each job due runs if this backend claims its run. The timer makes a
   * pass every minute; the e2e suite makes its own, and may say when it is.
   */
  async runDueJobs(now?: Date): Promise<void> {
    for (const job of this.jobs) {
      if (this.isStopping) {
        return;
      }
      const dueAt = lastDueTimeOf(now ?? new Date(), job.at);
      try {
        if (!(await this.claim(job.name, dueAt))) {
          continue;
        }
        await job.run(() => this.isStopping, dueAt);
        // A run cut short by a shutdown is not finished: it is made again later.
        if (!this.isStopping) {
          await this.prisma.scheduledJob.updateMany({
            where: { name: job.name, scheduledFor: dueAt },
            data: { finishedAt: new Date() },
          });
        }
      } catch (error) {
        this.logger.error(
          `The run of ${job.name} due at ${dueAt.toISOString()} failed`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  /** Whether this backend makes the run due at `dueAt`: the update matches the row once. */
  private async claim(name: string, dueAt: Date): Promise<boolean> {
    const now = new Date();
    await this.prisma.scheduledJob.createMany({ data: [{ name }], skipDuplicates: true });
    const { count } = await this.prisma.scheduledJob.updateMany({
      where: {
        name,
        OR: [
          { scheduledFor: null },
          { scheduledFor: { lt: dueAt } },
          { finishedAt: null, startedAt: { lt: new Date(now.getTime() - LOST_AFTER_MS) } },
        ],
      },
      data: { scheduledFor: dueAt, startedAt: now, finishedAt: null },
    });
    return count === 1;
  }
}
