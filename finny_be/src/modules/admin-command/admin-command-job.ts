import { ECompanyRole } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { ITemporaryPassword } from '../users/temporary-password.service';
import { IRecoveryAccount } from '../users/user-recovery.service';
import { IAdminCommand } from './admin-command.input';
import { INamedCompany } from './admin-command.rules';

/** A role the document takes away from who it is about. */
export interface IRoleRemoval {
  company: INamedCompany;
  role: ECompanyRole;
}

/** What a job works on, once the checks every job shares went through. */
export interface IAdminCommandSubject {
  command: IAdminCommand;
  account: IRecoveryAccount;
  /** Those the document names, in its order. */
  companies: INamedCompany[];
  removals: IRoleRemoval[];
}

/** The same for a job that adds the account when there is none: `account` is `null` then. */
export interface INewcomerSubject extends Omit<IAdminCommandSubject, 'account'> {
  account: IRecoveryAccount | null;
}

/** What a job saved, for the command to record, tell and mail. */
export interface IAdminCommandResult {
  account: { id: string; name: string; email: string };
  /** The command writes them last, in this order. */
  auditEntries: IAuditEntry[];
  /** Notices to others than the directors, whom the command tells itself. */
  noticeIds: string[];
  /** Emails whose temporary locks and counts went (QT-05 h): Redis forgets them after the save. */
  clearedEmails: string[];
  /** To mail to the owner of the account; `null` when the password stays. */
  password: ITemporaryPassword | null;
}

/**
 * Checks the rules of a job and writes, inside the serializable transaction of the command: it may
 * run again, uses only `tx`, and throws `AdminCommandStop` to leave everything as it was.
 */
type TSaveJob<TSubject> = (
  tx: Prisma.TransactionClient,
  subject: TSubject,
) => Promise<IAdminCommandResult>;

/** `prepare` does what must not happen inside the transaction, as hashing a password. */
interface IExistingAccountJob {
  canAddAccount: false;
  prepare(): Promise<TSaveJob<IAdminCommandSubject>>;
}

interface INewAccountJob {
  canAddAccount: true;
  prepare(): Promise<TSaveJob<INewcomerSubject>>;
}

/** One of the five jobs of FIN-01 QT-48a c. */
export type TAdminCommandJobHandler = IExistingAccountJob | INewAccountJob;
