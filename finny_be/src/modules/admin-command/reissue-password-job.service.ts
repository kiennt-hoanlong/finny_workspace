import { EAuditAction, ECompanyRole } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, SessionEndReason } from '@prisma/client';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { SessionsService } from '../sessions/sessions.service';
import { ITemporaryPassword, TemporaryPasswordService } from '../users/temporary-password.service';
import { composeUserEntry } from '../users/user-audit';
import { UserCredentialsService } from '../users/user-credentials.service';
import { UserRecoveryService } from '../users/user-recovery.service';
import { IAdminCommandResult, IAdminCommandSubject } from './admin-command-job';
import { ADMIN_COMMAND_TEXT, AdminCommandStop } from './admin-command.report';
import { decideReissue } from './role-job.rules';

/**
 * Gives an administrator who forgot the password a new temporary one (FIN-01 QT-48a c, Bảng 3.4
 * step 4): every session ends, the temporary locks and counts go.
 */
@Injectable()
export class ReissuePasswordJobService {
  readonly canAddAccount = false;

  constructor(
    private readonly recovery: UserRecoveryService,
    private readonly credentials: UserCredentialsService,
    private readonly temporaryPasswords: TemporaryPasswordService,
    private readonly sessions: SessionsService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly workingCompany: WorkingCompanyService,
  ) {}

  async prepare() {
    const password = await this.temporaryPasswords.create();
    return (tx: Prisma.TransactionClient, subject: IAdminCommandSubject) =>
      this.save(tx, subject, password);
  }

  private async save(
    tx: Prisma.TransactionClient,
    { command, account, companies }: IAdminCommandSubject,
    password: ITemporaryPassword,
  ): Promise<IAdminCommandResult> {
    const refusals = decideReissue({
      account,
      companies,
      otherAdministratorCompanyIds: await this.recovery.findCompaniesWithOtherHolder(
        tx,
        ECompanyRole.CompanyAdmin,
        companies.map(({ id }) => id),
        account.id,
      ),
      areAdminsUnavailable: command.adminsUnavailable !== null,
    });
    if (refusals.length > 0) {
      throw new AdminCommandStop(refusals);
    }
    const replaced = await this.credentials.issueTemporaryPassword(tx, account.id, password);
    if (!replaced) {
      throw new AdminCommandStop([ADMIN_COMMAND_TEXT.locked]);
    }
    await this.sessions.endAllOf(
      account.id,
      { reason: SessionEndReason.PASSWORD_RESET, endedById: null },
      tx,
    );
    await this.loginAttempts.clear(tx, [account.email]);
    const entry = composeUserEntry(EAuditAction.Update, account.id, {
      relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, account.id),
      before: { tempPasswordUntil: replaced.previousValidUntil?.toISOString() ?? null },
      after: { tempPasswordUntil: password.validUntil.toISOString(), mustChangePassword: true },
    });
    return {
      account,
      auditEntries: [entry],
      noticeIds: [],
      clearedEmails: [account.email],
      password,
    };
  }
}
