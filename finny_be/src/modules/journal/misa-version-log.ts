import { EAuditAction, EAuditObjectType, EMisaEntryAction, IUserRef } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** A change made to an entry in the MISA version, as the audit log has it. */
export interface IMisaStep {
  /** The line of the log. */
  id: string;
  step: EMisaEntryAction;
  occurredAt: Date;
  actor: IUserRef | null;
}

const STEPS: readonly EMisaEntryAction[] = Object.values(EMisaEntryAction);

/** The `step` a write to the MISA version leaves in its line. */
const readStep = (after: Prisma.JsonValue | null): EMisaEntryAction | undefined => {
  if (after === null || typeof after !== 'object' || Array.isArray(after)) {
    return undefined;
  }
  return STEPS.find((step) => step === after.step);
};

/** What was done to an entry in the MISA version, newest first; only the newest `take` of it. */
export const findMisaSteps = async (
  client: Prisma.TransactionClient,
  { id, companyId }: { id: string; companyId: string },
  take?: number,
): Promise<IMisaStep[]> => {
  const lines = await client.auditLog.findMany({
    where: {
      objectType: EAuditObjectType.MisaVersionEntry,
      objectId: id,
      companyId,
      action: EAuditAction.Update,
    },
    orderBy: { seq: 'desc' },
    take,
    select: {
      seq: true,
      occurredAt: true,
      after: true,
      actor: { select: { id: true, name: true } },
    },
  });
  return lines.flatMap(({ seq, occurredAt, after, actor }) => {
    const step = readStep(after);
    return step === undefined ? [] : [{ id: String(seq), step, occurredAt, actor }];
  });
};
