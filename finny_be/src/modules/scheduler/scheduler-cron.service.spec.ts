import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { TEnv } from '../../config/env.schema';
import { JobRunnerService } from './job-runner.service';
import { LedgerCheckJobService } from './ledger-check-job.service';
import { MonthlyReportJobService } from './monthly-report-job.service';
import { ResignationJobService } from './resignation-job.service';
import { RetentionJobService } from './retention-job.service';
import { SchedulerCronService } from './scheduler-cron.service';

describe('SchedulerCronService', () => {
  const settings: Record<string, string> = {
    JOB_RESIGNATION_CRON: '0 0 * * *',
    JOB_RETENTION_CRON: '* * * * *',
    JOB_MONTHLY_REPORT_CRON: '30 0 1 * *',
    JOB_LEDGER_CHECK_CRON: '0 23 * * *',
  };
  const registry = new SchedulerRegistry();
  const runner = {
    run: jest.fn((_name: string, work: () => Promise<void>) => work().then(() => true)),
  };
  const resignation = { run: jest.fn().mockResolvedValue(undefined) };
  const retention = { run: jest.fn().mockResolvedValue(undefined) };
  const report = { run: jest.fn().mockResolvedValue(undefined) };
  const ledgerCheck = { run: jest.fn().mockResolvedValue(undefined) };
  const service = new SchedulerCronService(
    { get: (key: string) => settings[key] } as unknown as ConfigService<TEnv, true>,
    registry,
    runner as unknown as JobRunnerService,
    resignation as unknown as ResignationJobService,
    retention as unknown as RetentionJobService,
    report as unknown as MonthlyReportJobService,
    ledgerCheck as unknown as LedgerCheckJobService,
  );

  afterEach(() => {
    service.onModuleDestroy();
  });

  it('schedules the four jobs at the times the environment gives, in Viet Nam time', () => {
    service.onModuleInit();

    const jobs = registry.getCronJobs();
    expect([...jobs.keys()].sort()).toEqual(['00:00', '02:00', '23:00', 'monthly-report']);
    const at = (name: string): CronJob => jobs.get(name) as CronJob;
    expect(at('02:00').cronTime.source).toBe('* * * * *');
    expect(at('00:00').cronTime.source).toBe('0 0 * * *');
    expect(at('23:00').cronTime.source).toBe('0 23 * * *');
    expect(at('00:00').cronTime.timeZone).toBe('Asia/Ho_Chi_Minh');
  });

  it('runs a job through the runner, so one process at a time does it', async () => {
    await service.runNow('02:00');

    expect(runner.run).toHaveBeenCalledWith('02:00', expect.any(Function));
    expect(retention.run).toHaveBeenCalledTimes(1);
  });
});
