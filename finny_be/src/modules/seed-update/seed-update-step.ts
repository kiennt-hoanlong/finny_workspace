import { Prisma } from '@prisma/client';
import { TReadBooks } from '../../database/row-lock';
import { IAuditEntry } from '../audit-log/audit-log.service';

/** One row to change: as printed, how to write it, and its line of the audit log. */
export interface ISeedUpdateChange {
  text: string;
  write: (tx: Prisma.TransactionClient) => Promise<void>;
  /** `null`: the line of another change of the step tells of it. */
  entry: IAuditEntry | null;
}

/** What a step finds, each row as printed to whoever runs the command. */
export interface ISeedUpdatePlan {
  changes: ISeedUpdateChange[];
  /** Rows a user changed since they were seeded: left as they are. */
  kept: string[];
  upToDate: string[];
  /** Rows the step looked for: never made here. */
  missing: string[];
  /** Rows that should change and cannot yet, with why: once that is settled, a run changes them. */
  pending: string[];
  /** What a person should look at: no row of these is left to change. */
  notes: string[];
  /** Why nothing of the step may be written. The steps after it still run. */
  blocked: string[];
}

export const EMPTY_PLAN: ISeedUpdatePlan = {
  changes: [],
  kept: [],
  upToDate: [],
  missing: [],
  pending: [],
  notes: [],
  blocked: [],
};

/** How a step is run. */
export interface ISeedUpdateRun {
  /** A step holds rows only when it writes: a look keeps nobody waiting. */
  isWriting: boolean;
  /** The books as they are now, once the row asked about is held (`writeBehindRowLock`). */
  readBooks: TReadBooks;
}

/**
 * One change of the seeded data. `plan` reads through `tx` and writes nothing: a look prints it, and
 * a write runs its changes in the same transaction. A step run again finds nothing left to change.
 */
export interface ISeedUpdateStep {
  name: string;
  title: string;
  plan: (tx: Prisma.TransactionClient, run: ISeedUpdateRun) => Promise<ISeedUpdatePlan>;
}
