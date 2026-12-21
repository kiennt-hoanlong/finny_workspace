import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { BUSINESS_TIME_ZONE } from '../../common/rules/calendar';
import { TEnv } from '../../config/env.schema';
import { JobRunnerService } from './job-runner.service';
import { LedgerCheckJobService } from './ledger-check-job.service';
import { MonthlyReportJobService } from './monthly-report-job.service';
import { ResignationJobService } from './resignation-job.service';
import { RetentionJobService } from './retention-job.service';

export type TJobName = '00:00' | '02:00' | 'monthly-report' | '23:00';

/**
 * The jobs the system runs on its own (FIN-01 and FIN-13 system-jobs): when, from the environment
 * (the times of the spec unless told otherwise), read in Viet Nam time, each through the runner so
 * one process at a time does it.
 */
@Injectable()
export class SchedulerCronService implements OnModuleInit, OnModuleDestroy {
  private readonly jobs: Record<TJobName, { cron: string; work: () => Promise<void> }>;

  constructor(
    config: ConfigService<TEnv, true>,
    private readonly registry: SchedulerRegistry,
    private readonly runner: JobRunnerService,
    resignation: ResignationJobService,
    retention: RetentionJobService,
    report: MonthlyReportJobService,
    ledgerCheck: LedgerCheckJobService,
  ) {
    this.jobs = {
      '00:00': {
        cron: config.get('JOB_RESIGNATION_CRON', { infer: true }),
        work: () => resignation.run(),
      },
      '02:00': {
        cron: config.get('JOB_RETENTION_CRON', { infer: true }),
        work: () => retention.run(),
      },
      'monthly-report': {
        cron: config.get('JOB_MONTHLY_REPORT_CRON', { infer: true }),
        work: () => report.run(),
      },
      '23:00': {
        cron: config.get('JOB_LEDGER_CHECK_CRON', { infer: true }),
        work: () => ledgerCheck.run(),
      },
    };
  }

  onModuleInit(): void {
    for (const name of Object.keys(this.jobs) as TJobName[]) {
      const job = CronJob.from({
        cronTime: this.jobs[name].cron,
        onTick: () => {
          void this.runNow(name);
        },
        start: true,
        timeZone: BUSINESS_TIME_ZONE,
      });
      this.registry.addCronJob(name, job);
    }
  }

  onModuleDestroy(): void {
    for (const name of this.registry.getCronJobs().keys()) {
      this.registry.deleteCronJob(name);
    }
  }

  /** Runs a job now, as its schedule would. */
  async runNow(name: TJobName): Promise<boolean> {
    return this.runner.run(name, this.jobs[name].work);
  }
}
