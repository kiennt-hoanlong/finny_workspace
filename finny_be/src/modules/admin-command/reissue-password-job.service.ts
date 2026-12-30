import { EAuditAction } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { WorkingCompanyService } from '../auth/working-company.service';
import { ITemporaryPassword } from '../users/temporary-password.service';
import { composeUserEntry } from '../users/user-audit';
import { UserCredentialsService } from '../users/user-credentials.service';
import { UserRecoveryService } from '../users/user-recovery.service';
import {
  IAdminCommandJob,
  IAdminCommandSubject,
  IAdminCommandWork,
  IJobChange,
  IJobResult,
  summarizeJob,
} from './admin-command-job';
import { AdminCommandPasswordService } from './admin-command-password.service';
import { ADMIN_COMMAND_TEXT, AdminCommandStop } from './admin-command.report';
import { decideReissue } from './admin-command.rules';

/**
 * Gives a new temporary password to an administrator who forgot theirs (FIN-01 QT-48a c, Bảng 3.4
 * step 4), while the account is not locked: the old password is gone, no session is open and the
 * temporary locks are lifted. What the "Cấp mật khẩu tạm" button does, under a signed document.
 */
@Injectable()
export class ReissuePasswordJobService implements IAdminCommandJob {
  constructor(
    private readonly recovery: UserRecoveryService,
    private readonly credentials: UserCredentialsService,
    private readonly password: AdminCommandPasswordService,
    private readonly workingCompany: WorkingCompanyService,
  ) {}

  async prepare(): Promise<IAdminCommandWork> {
    const password = await this.password.create();
    return {
      save: (tx, subject) => this.save(tx, subject, password),
      finish: (subject) => this.finish(subject, password),
    };
  }

  private async save(
    tx: Prisma.TransactionClient,
    { command, account, companies }: IAdminCommandSubject,
    password: ITemporaryPassword,
  ): Promise<IJobChange> {
    const refusals = decideReissue({
      isLocked: account.status === UserStatus.LOCKED,
      hasResigned: account.hasResigned,
      companies,
      administratorCompanyIds: account.administratorCompanyIds,
      resigningCompanyIds: account.resigningCompanyIds,
      otherAdministratorCompanyIds: await this.recovery.findCompaniesWithOtherAdministrator(
        tx,
        companies.map(({ id }) => id),
        account.id,
      ),
      areAdminsUnavailable: command.adminsUnavailable !== null,
    });
    if (refusals.length > 0) {
      throw new AdminCommandStop(refusals);
    }
    // The statement matches no locked account: one locked meanwhile stops the command (E06).
    const replaced = await this.credentials.issueTemporaryPassword(tx, account.id, password);
    if (!replaced) {
      throw new AdminCommandStop([ADMIN_COMMAND_TEXT.locked]);
    }
    await this.password.clearAccess(tx, account);
    return {
      entries: [
        composeUserEntry(EAuditAction.Update, account.id, {
          relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, account.id),
          before: { tempPasswordUntil: replaced.previousValidUntil?.toISOString() ?? null },
          after: { tempPasswordUntil: password.validUntil.toISOString(), mustChangePassword: true },
        }),
      ],
    };
  }

  private async finish(
    subject: IAdminCommandSubject,
    password: ITemporaryPassword,
  ): Promise<IJobResult> {
    const isMailed = await this.password.deliver(subject.account, password);
    const job = summarizeJob(subject);
    return {
      sentence: isMailed
        ? ADMIN_COMMAND_TEXT.reissued(job)
        : ADMIN_COMMAND_TEXT.reissuedNotMailed(job),
      isComplete: isMailed,
    };
  }
}
