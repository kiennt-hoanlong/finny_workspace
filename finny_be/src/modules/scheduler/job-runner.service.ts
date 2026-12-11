import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { JobFailureService } from './job-failure.service';

/** Longer than any run: a process that dies holding it frees the job after this. */
const LEASE_MS = 30 * 60 * 1000;

/**
 * Runs a scheduled job in one process at a time (QT-43.6 d): the run takes the job's lease in one
 * statement, which only succeeds when nobody holds it. A failed run is recorded and reported, never
 * thrown: the next run does what is left (QT-43.6a).
 */
@Injectable()
export class JobRunnerService {
  private readonly logger = new Logger(JobRunnerService.name);

  private readonly holder = randomUUID();

  constructor(
    private readonly prisma: PrismaService,
    private readonly failures: JobFailureService,
  ) {}

  /** Whether this process ran the job. */
  async run(name: string, work: () => Promise<void>): Promise<boolean> {
    const until = new Date(Date.now() + LEASE_MS);
    const taken = await this.prisma.$queryRaw<{ name: string }[]>`
      INSERT INTO "job_leases" ("name", "lockedUntil", "lockedBy")
      VALUES (${name}, ${until}, ${this.holder})
      ON CONFLICT ("name") DO UPDATE
        SET "lockedUntil" = EXCLUDED."lockedUntil", "lockedBy" = EXCLUDED."lockedBy"
        WHERE "job_leases"."lockedUntil" < now()
      RETURNING "name"`;
    if (taken.length === 0) {
      return false;
    }
    try {
      await work();
    } catch (error) {
      this.logger.error({ err: error, job: name }, 'Scheduled job failed');
      await this.failures.record(name, error);
    } finally {
      await this.prisma.jobLease.updateMany({
        where: { name, lockedBy: this.holder },
        data: { lockedUntil: new Date() },
      });
    }
    return true;
  }
}
