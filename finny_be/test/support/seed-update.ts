import { EAuditSource } from '@finny/shared';
import { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { PrismaClient } from '@prisma/client';
import { SeedUpdateCommandModule } from '../../src/modules/seed-update/seed-update-command.module';
import { ISeedUpdateStep } from '../../src/modules/seed-update/seed-update-step';
import {
  ISeedUpdateStepOutcome,
  SeedUpdateService,
} from '../../src/modules/seed-update/seed-update.service';

/** Who runs the command in the tests. */
export const RUNNER = 'Nguyễn Văn A';

/** What `node dist/seed-update.js` starts, for one step at a time. */
export interface ISeedUpdateCommand {
  /** A look: writes nothing. */
  look: (step: ISeedUpdateStep) => Promise<ISeedUpdateStepOutcome>;
  /** With `--apply`, run by `RUNNER`. */
  apply: (step: ISeedUpdateStep) => Promise<ISeedUpdateStepOutcome>;
  service: SeedUpdateService;
  close: () => Promise<void>;
}

export const startSeedUpdate = async (): Promise<ISeedUpdateCommand> => {
  const context: INestApplicationContext = await NestFactory.createApplicationContext(
    SeedUpdateCommandModule,
    { logger: false },
  );
  const service = context.get(SeedUpdateService);
  const run = async (step: ISeedUpdateStep, runBy: string | null) => {
    const { steps } = await service.run({ runBy }, [step]);
    const [outcome] = steps;
    if (!outcome) throw new Error('The step was not run');
    return outcome;
  };
  return {
    look: (step) => run(step, null),
    apply: (step) => run(step, RUNNER),
    service,
    close: () => context.close(),
  };
};

/** The lines the command wrote to the audit log, in order. */
export const findSetupLines = (prisma: PrismaClient) =>
  prisma.auditLog.findMany({
    where: { source: EAuditSource.Setup, runBy: RUNNER },
    orderBy: { seq: 'asc' },
    select: {
      action: true,
      objectType: true,
      objectId: true,
      companyId: true,
      actorId: true,
      before: true,
      after: true,
    },
  });
