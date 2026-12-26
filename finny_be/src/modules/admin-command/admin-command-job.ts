import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IRecoveryAccount } from '../users/user-recovery.service';
import { IAdminCommand } from './admin-command.input';
import { INamedCompany } from './admin-command.rules';

/** What a job works on, once the checks every job shares went through. */
export interface IAdminCommandSubject {
  command: IAdminCommand;
  account: IRecoveryAccount;
  /** Those the document names, in its order. */
  companies: INamedCompany[];
}

/** One run of a job. */
export interface IAdminCommandWork {
  /**
   * Checks the rules of this job and writes, inside the serializable transaction of the command: it
   * may run again, uses only `tx`, and throws `AdminCommandStop` to leave everything as it was.
   * Answers the audit line, which the command writes last.
   */
  save(tx: Prisma.TransactionClient, subject: IAdminCommandSubject): Promise<IAuditEntry>;
  /** What follows once that is saved. Whether the temporary password left. */
  finish(subject: IAdminCommandSubject): Promise<{ isMailed: boolean }>;
}

/** One of the five jobs of FIN-01 QT-48a c. */
export interface IAdminCommandJob {
  /** What must not happen inside the transaction, as hashing a password. */
  prepare(): Promise<IAdminCommandWork>;
}
