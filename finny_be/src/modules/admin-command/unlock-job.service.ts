import { ECompanyRole, EAuditAction } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, SessionEndReason, UserStatus } from '@prisma/client';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { SessionsService } from '../sessions/sessions.service';
import { ITemporaryPassword, TemporaryPasswordService } from '../users/temporary-password.service';
import { composeUserEntry } from '../users/user-audit';
import { UserCredentialsService } from '../users/user-credentials.service';
import { UserRecoveryService } from '../users/user-recovery.service';
import { IAdminCommandResult, IAdminCommandSubject } from './admin-command-job';
import { ADMIN_COMMAND_TEXT, AdminCommandStop } from './admin-command.report';
import { decideUnlock } from './admin-command.rules';

/**
 * Unlocks an administrator, the only way back from an emergency lock (FIN-01 QT-10a e, QT-48 d):
 * the account is active again with a new temporary password, no session is open and its temporary
 * locks and counts are gone (Bảng 3.4 step 4).
 */
@Injectable()
export class UnlockJobService {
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
    const refusals = decideUnlock({
      isLocked: account.status === UserStatus.LOCKED,
      isEmergencyLocked: account.isEmergencyLocked,
      hasResigned: account.hasResigned,
      companies,
      administratorCompanyIds: account.roles
        .filter(({ role }) => role === ECompanyRole.CompanyAdmin)
        .map(({ companyId }) => companyId),
      resigningCompanyIds: account.resigningCompanyIds,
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
    if (!(await this.credentials.unlockByDocument(tx, account.id, password))) {
      throw new AdminCommandStop([ADMIN_COMMAND_TEXT.notLocked]);
    }
    // Every lock has ended them already. Step 4 asks for it, and a stray one must not stay open.
    await this.sessions.endAllOf(
      account.id,
      { reason: SessionEndReason.PASSWORD_RESET, endedById: null },
      tx,
    );
    await this.loginAttempts.clear(tx, [account.email]);
    const entry = composeUserEntry(EAuditAction.Update, account.id, {
      relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, account.id),
      before: {
        status: account.status,
        lockedAt: account.lockedAt,
        lockedById: account.lockedById,
        isEmergencyLocked: account.isEmergencyLocked,
      },
      after: {
        status: UserStatus.ACTIVE,
        lockedAt: null,
        lockedById: null,
        isEmergencyLocked: false,
        mustChangePassword: true,
        tempPasswordUntil: password.validUntil.toISOString(),
      },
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
