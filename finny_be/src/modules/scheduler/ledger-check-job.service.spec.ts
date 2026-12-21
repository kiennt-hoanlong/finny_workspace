import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';
import { LedgerNightlyCheckService } from '../journal/ledger-nightly-check.service';
import { JobRunnerService } from './job-runner.service';
import { LedgerCheckJobService } from './ledger-check-job.service';

describe('LedgerCheckJobService', () => {
  const compose = (isEnabled: boolean) => {
    const runner = {
      run: jest.fn((_name: string, work: () => Promise<void>) => work().then(() => true)),
    };
    const nightly = {
      sweep: jest.fn().mockResolvedValue(0),
      run: jest.fn().mockResolvedValue(undefined),
    };
    const job = new LedgerCheckJobService(
      { get: () => isEnabled } as unknown as ConfigService<TEnv, true>,
      runner as unknown as JobRunnerService,
      nightly as unknown as LedgerNightlyCheckService,
    );
    return { job, runner, nightly };
  };

  it('ends the runs left and makes the night up as the backend starts, under the lease of 23:00', async () => {
    const { job, runner, nightly } = compose(true);

    job.onApplicationBootstrap();
    await job.onModuleDestroy();

    expect(nightly.sweep).toHaveBeenCalledTimes(1);
    expect(runner.run).toHaveBeenCalledWith('23:00', expect.any(Function));
    expect(nightly.run).toHaveBeenCalledTimes(1);
  });

  it('does nothing at start-up when the scheduled jobs are off', async () => {
    const { job, runner, nightly } = compose(false);

    job.onApplicationBootstrap();
    await job.onModuleDestroy();

    expect(nightly.sweep).not.toHaveBeenCalled();
    expect(runner.run).not.toHaveBeenCalled();
  });

  it('does not stop the backend from starting when the database refuses', async () => {
    const { job, nightly } = compose(true);
    nightly.sweep.mockRejectedValue(new Error('database gone'));

    job.onApplicationBootstrap();

    await expect(job.onModuleDestroy()).resolves.toBeUndefined();
    expect(nightly.run).not.toHaveBeenCalled();
  });

  it('asks the night to stop between two companies once the backend shuts down', async () => {
    const { job, nightly } = compose(false);
    await job.run();
    const [, isStopping] = nightly.run.mock.calls[0] as [undefined, () => boolean];
    expect(isStopping()).toBe(false);

    await job.onModuleDestroy();

    expect(isStopping()).toBe(true);
  });
});
