import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';

/** One row to change: as printed, how to write it, and its line of the audit log. */
export interface ISeedUpdateChange {
  text: string;
  write: (tx: Prisma.TransactionClient) => Promise<void>;
  entry: IAuditEntry;
}

/** What a step finds, each row as printed to whoever runs the command. */
export interface ISeedUpdatePlan {
  changes: ISeedUpdateChange[];
  /** Rows a user changed since they were seeded: left as they are. */
  kept: string[];
  upToDate: string[];
  /** Rows the step looked for: never made here. */
  missing: string[];
}

/**
 * One change of the seeded data. `plan` reads through `tx` and writes nothing: a look prints it, and
 * a write runs its changes in the same transaction. A step run again finds nothing left to change.
 */
export interface ISeedUpdateStep {
  name: string;
  title: string;
  plan: (tx: Prisma.TransactionClient) => Promise<ISeedUpdatePlan>;
}
