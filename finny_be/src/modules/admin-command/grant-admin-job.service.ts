import { EAuditAction, ECompanyRole } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, SessionEndReason, UserStatus } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { CustodianNoticesService } from '../custodians/custodian-notices.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { findRoleNames } from '../roles/role-names';
import { SessionsService } from '../sessions/sessions.service';
import { ITemporaryPassword, TemporaryPasswordService } from '../users/temporary-password.service';
import { composeUserEntry } from '../users/user-audit';
import { UserCredentialsService } from '../users/user-credentials.service';
import { UserRecoveryService } from '../users/user-recovery.service';
import { IAdminCommandResult, INewcomerSubject } from './admin-command-job';
import { ADMIN_COMMAND_TEXT, AdminCommandStop } from './admin-command.report';
import { INamedCompany } from './admin-command.rules';
import { RoleChangeService } from './role-change.service';
import { findOtherAdministrators } from './role-job.rules';

type TSavedPart = Pick<IAdminCommandResult, 'auditEntries' | 'noticeIds' | 'clearedEmails'>;

/**
 * Makes someone the administrator of the companies of the document (FIN-01 QT-48b e f, Bảng 3.4
 * step 4): adds the account when there is none, takes away the roles the document names, and locks
 * the open accounts of former administrators there who have resigned.
 */
@Injectable()
export class GrantAdminJobService {
  readonly canAddAccount = true;

  constructor(
    private readonly roles: RoleChangeService,
    private readonly recovery: UserRecoveryService,
    private readonly credentials: UserCredentialsService,
    private readonly temporaryPasswords: TemporaryPasswordService,
    private readonly sessions: SessionsService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly notifications: NotificationsService,
    private readonly custodians: CustodianNoticesService,
  ) {}

  async prepare() {
    // Whether an account is to be added is only known in the transaction, too late to hash.
    const password = await this.temporaryPasswords.create();
    return (tx: Prisma.TransactionClient, subject: INewcomerSubject) =>
      this.save(tx, subject, password);
  }

  private async save(
    tx: Prisma.TransactionClient,
    subject: INewcomerSubject,
    password: ITemporaryPassword,
  ): Promise<IAdminCommandResult> {
    const { account, companies, removals } = subject;
    const given = ECompanyRole.CompanyAdmin;
    if (account) {
      await this.roles.assertAllowed(tx, { ...subject, account }, given);
    } else {
      await this.assertNewcomerAllowed(tx, subject);
    }
    // Step 4 in its order: the account, the former administrators, the roles.
    const added = account ? null : await this.addAccount(tx, subject, password);
    const locked = await this.lockFormerAdministrators(tx, companies);
    const person = account ?? added?.account;
    if (!person) {
      throw new Error('Neither an account found nor one added');
    }
    const changed = await this.roles.apply(tx, {
      userId: person.id,
      held: account?.roles ?? [],
      removals,
      companies,
      given,
    });
    return {
      account: person,
      auditEntries: [
        ...(added ? [added.entry] : []),
        ...locked.auditEntries,
        ...changed.auditEntries,
      ],
      noticeIds: [...locked.noticeIds, ...changed.noticeIds],
      clearedEmails: [...(added ? [person.email] : []), ...locked.clearedEmails],
      password: added ? password : null,
    };
  }

  /** Of the rules only two can hold against someone without an account: no role to lose, and 3d. */
  private async assertNewcomerAllowed(
    tx: Prisma.TransactionClient,
    { command, companies, removals }: INewcomerSubject,
  ): Promise<void> {
    const names = await findRoleNames(tx);
    const notHeld = removals.map(({ company, role }) =>
      ADMIN_COMMAND_TEXT.removalNotHeld(names.get(role) ?? role, company.name),
    );
    const refusals =
      notHeld.length > 0
        ? notHeld
        : findOtherAdministrators(
            companies,
            await this.recovery.findCompaniesWithOtherHolder(
              tx,
              ECompanyRole.CompanyAdmin,
              companies.map(({ id }) => id),
              null,
            ),
            command.adminsUnavailable !== null,
          );
    if (refusals.length > 0) {
      throw new AdminCommandStop(refusals);
    }
  }

  private async addAccount(
    tx: Prisma.TransactionClient,
    { command }: INewcomerSubject,
    password: ITemporaryPassword,
  ) {
    // The command has checked it is there (3a).
    const name = command.name ?? '';
    const account = await this.credentials.create(
      tx,
      { email: command.email, name, phone: null },
      password,
    );
    await this.loginAttempts.clear(tx, [account.email]);
    const { id, ...after } = account;
    return {
      account,
      entry: composeUserEntry(EAuditAction.Create, id, { after, relatedCompanyIds: [] }),
    };
  }

  /** What every lock does (QT-10 a, QT-05 h), for those who resigned with their account open. */
  private async lockFormerAdministrators(
    tx: Prisma.TransactionClient,
    companies: INamedCompany[],
  ): Promise<TSavedPart> {
    const lockedAt = new Date();
    const former = await this.recovery.lockResignedAdministrators(
      tx,
      companies.map(({ id }) => id),
      lockedAt,
    );
    const at = lockedAt.toISOString();
    const auditEntries: IAuditEntry[] = [];
    const noticeIds: string[] = [];
    for (const { id, email } of former) {
      await this.sessions.endAllOf(
        id,
        { reason: SessionEndReason.ACCOUNT_LOCKED, endedById: null },
        tx,
      );
      await this.loginAttempts.clear(tx, [email]);
      noticeIds.push(
        await this.notifications.record(tx, {
          kind: ENotificationKind.AccountLocked,
          recipientUserId: id,
          payload: { at, isEmergency: false },
        }),
        ...(await this.custodians.recordIneligible(tx, id)),
      );
      auditEntries.push(
        composeUserEntry(EAuditAction.Update, id, {
          relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, id),
          before: { status: UserStatus.ACTIVE, lockedAt: null },
          after: {
            status: UserStatus.LOCKED,
            lockedAt: at,
            isEmergencyLocked: false,
            reason: 'RESIGNED',
          },
        }),
      );
    }
    return { auditEntries, noticeIds, clearedEmails: former.map(({ email }) => email) };
  }
}
