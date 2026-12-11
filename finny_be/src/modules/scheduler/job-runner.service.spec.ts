import { PrismaService } from '../../database/prisma.service';
import { JobFailureService } from './job-failure.service';
import { JobRunnerService } from './job-runner.service';

describe('JobRunnerService (QT-43.6 d, QT-43.6a)', () => {
  const prisma = { $queryRaw: jest.fn(), jobLease: { updateMany: jest.fn() } };
  const failures = { record: jest.fn() };
  const runner = new JobRunnerService(
    prisma as unknown as PrismaService,
    failures as unknown as JobFailureService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.jobLease.updateMany.mockResolvedValue({ count: 1 });
  });

  it('runs the job once it holds the lease, then gives the lease back', async () => {
    prisma.$queryRaw.mockResolvedValue([{ name: '00:00' }]);
    const work = jest.fn().mockResolvedValue(undefined);

    await expect(runner.run('00:00', work)).resolves.toBe(true);
    expect(work).toHaveBeenCalledTimes(1);
    expect(prisma.jobLease.updateMany).toHaveBeenCalledTimes(1);
  });

  it('does nothing while another process holds the lease (E05)', async () => {
    prisma.$queryRaw.mockResolvedValue([]);
    const work = jest.fn();

    await expect(runner.run('00:00', work)).resolves.toBe(false);
    expect(work).not.toHaveBeenCalled();
  });

  it('records a failure instead of throwing, and still gives the lease back (E06)', async () => {
    prisma.$queryRaw.mockResolvedValue([{ name: '00:00' }]);
    const error = new Error('database gone');

    await expect(runner.run('00:00', () => Promise.reject(error))).resolves.toBe(true);
    expect(failures.record).toHaveBeenCalledWith('00:00', error);
    expect(prisma.jobLease.updateMany).toHaveBeenCalledTimes(1);
  });
});
