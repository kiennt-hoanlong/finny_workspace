import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IRecoveryAccount } from '../users/user-recovery.service';
import { IAdminCommand } from './admin-command.input';
import { IJobSummary } from './admin-command.report';
import { INamedCompany } from './admin-command.rules';

/** What a job works on, once the checks every job shares went through. */
export interface IAdminCommandSubject {
  command: IAdminCommand;
  account: IRecoveryAccount;
  /** Those the document names, in its order. */
  companies: INamedCompany[];
}

/** What a job saved. */
export interface IJobChange {
  /** Its lines of the audit log, which the command writes last, each with who ran it. */
  entries: IAuditEntry[];
  /** The role it gave, as a control notice names it (QT-24 d). */
  roleName?: string;
}

/** What a job tells the terminal once it is saved. */
export interface IJobResult {
  /** Its sentence of Bảng 3.4 step 6. */
  sentence: string;
  /** `false`: something the runner has to act on did not happen, as a temporary password unsent. */
  isComplete: boolean;
}

/** One run of a job. */
export interface IAdminCommandWork {
  /**
   * Checks the rules of this job and writes, inside the serializable transaction of the command: it
   * may run again, uses only `tx`, and throws `AdminCommandStop` to leave everything as it was.
   */
  save(tx: Prisma.TransactionClient, subject: IAdminCommandSubject): Promise<IJobChange>;
  /** What follows once that is saved. */
  finish(subject: IAdminCommandSubject): Promise<IJobResult>;
}

/** One of the jobs of FIN-01 QT-48a c. */
export interface IAdminCommandJob {
  /** What must not happen inside the transaction, as hashing a password. */
  prepare(): Promise<IAdminCommandWork>;
}

/** Who and what the sentence of a finished job names. */
export const summarizeJob = ({
  command,
  account,
  companies,
}: IAdminCommandSubject): IJobSummary => ({
  accountName: account.name,
  email: account.email,
  companyNames: companies.map(({ name }) => name),
  documentNo: command.documentNo,
});
