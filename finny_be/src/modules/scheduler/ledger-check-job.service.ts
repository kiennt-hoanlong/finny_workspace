import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';
import { LedgerNightlyCheckService } from '../journal/ledger-nightly-check.service';
import { JobRunnerService } from './job-runner.service';

/** The lease of the job, which its schedule and its start-up both take: one of them runs it. */
const JOB_NAME = '23:00';

/**
 * 23:00: the books of every company compared and checked (FIN-13 system-jobs). A backend that was
 * down at that time makes the night up as it starts, and ends the runs its last process left
 * (data-design 5.9). A company that has the runs of that night already is passed over.
 */
@Injectable()
export class LedgerCheckJobService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(LedgerCheckJobService.name);

  private readonly isEnabled: boolean;

  private isStopping = false;

  private startUp: Promise<void> = Promise.resolve();

  constructor(
    config: ConfigService<TEnv, true>,
    private readonly runner: JobRunnerService,
    private readonly nightly: LedgerNightlyCheckService,
  ) {
    this.isEnabled = config.get('SCHEDULED_JOBS_ENABLED', { infer: true });
  }

  /** Not waited for: the backend answers while it goes on. */
  onApplicationBootstrap(): void {
    if (this.isEnabled) {
      this.startUp = this.makeUp();
    }
  }

  /** Waits for the company being checked; the next start makes up the others. */
  async onModuleDestroy(): Promise<void> {
    this.isStopping = true;
    await this.startUp;
  }

  async run(): Promise<void> {
    await this.nightly.run(undefined, () => this.isStopping);
  }

  private async makeUp(): Promise<void> {
    try {
      await this.nightly.sweep();
      await this.runner.run(JOB_NAME, () => this.run());
    } catch (error) {
      this.logger.error({ err: error }, 'Could not make up the nightly check of the books');
    }
  }
}
