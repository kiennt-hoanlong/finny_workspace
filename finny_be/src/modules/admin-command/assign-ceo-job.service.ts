import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  ROLE_ORIGINAL_NAMES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, SessionEndReason, UserStatus } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { composeAssignmentKey } from '../roles/role-assignments.service';
import { composeNoticeRoleNames, findRoleNames } from '../roles/role-names';
import { SessionsService } from '../sessions/sessions.service';
import { composeUserEntry } from '../users/user-audit';
import { UsersService } from '../users/users.service';
import {
  IAdminCommandJob,
  IAdminCommandSubject,
  IAdminCommandWork,
  IJobChange,
  summarizeJob,
} from './admin-command-job';
import { ADMIN_COMMAND_TEXT, AdminCommandStop } from './admin-command.report';
import { decideCeoAssignment } from './admin-command.rules';

const { Ceo } = ECompanyRole;

/**
 * Gives the director role at every company of the document (FIN-01 QT-48 d, Bảng 3.4 step 4): the
 * only way to give it after the setup, since no administrator can (QT-45.3 d). The screen refuses
 * an inactive company and asks for a password; the command does neither (QT-16.3 a). What it
 * writes reads as the "Gán vai trò" dialog writes it.
 */
@Injectable()
export class AssignCeoJobService implements IAdminCommandJob {
  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
  ) {}

  prepare(): Promise<IAdminCommandWork> {
    // The display name read by the save, for the sentence the terminal shows after it.
    let displayName = ROLE_ORIGINAL_NAMES[Ceo];
    return Promise.resolve({
      save: async (tx, subject) => {
        const names = await findRoleNames(tx);
        displayName = names.get(Ceo) ?? displayName;
        return this.save(tx, subject, names);
      },
      finish: (subject) =>
        Promise.resolve({
          sentence: ADMIN_COMMAND_TEXT.ceoAssigned({
            ...summarizeJob(subject),
            roleName: displayName,
          }),
          isComplete: true,
        }),
    });
  }

  private async save(
    tx: Prisma.TransactionClient,
    { account, companies }: IAdminCommandSubject,
    names: ReadonlyMap<ECompanyRole, string>,
  ): Promise<IJobChange> {
    const refusals = decideCeoAssignment({
      accountName: account.name,
      isLocked: account.status === UserStatus.LOCKED,
      hasResigned: account.hasResigned,
      companies,
      resigningCompanyIds: account.resigningCompanyIds,
      held: account.roles,
      roleNames: names,
    });
    if (refusals.length > 0) {
      throw new AdminCommandStop(refusals);
    }
    // Nobody gave it: `assignedById` stays empty, as for the setup.
    await tx.userCompanyRole.createMany({
      data: companies.map(({ id }) => ({ userId: account.id, companyId: id, role: Ceo })),
    });
    const entries = companies.map(({ id }): IAuditEntry => {
      const before = account.roles
        .filter(({ companyId }) => companyId === id)
        .map(({ role }) => role);
      return {
        action: EAuditAction.Create,
        objectType: EAuditObjectType.UserCompanyRole,
        module: EAuditModule.Fin01,
        objectId: composeAssignmentKey(account.id, id),
        companyId: id,
        before: { userId: account.id, companyId: id, roles: before },
        after: { userId: account.id, companyId: id, roles: [...before, Ceo], assignedRoles: [Ceo] },
      };
    });
    const first = companies[0];
    if (account.roles.length === 0 && first) {
      entries.push(...(await this.fillDefaultCompany(tx, account.id, first.id)));
    }
    // QT-07 c: a role given ends every session of its holder.
    await this.sessions.endAllOf(
      account.id,
      { reason: SessionEndReason.ROLE_CHANGED, endedById: null },
      tx,
    );
    return { entries, roleName: composeNoticeRoleNames(names, [Ceo]) };
  }

  /** QT-08 c: the first role of someone who holds none makes its company their default one. */
  private async fillDefaultCompany(
    tx: Prisma.TransactionClient,
    userId: string,
    companyId: string,
  ): Promise<IAuditEntry[]> {
    const previous = await this.users.setDefaultCompany(tx, userId, companyId);
    return previous === companyId
      ? []
      : [
          composeUserEntry(EAuditAction.Update, userId, {
            relatedCompanyIds: [companyId],
            before: { defaultCompanyId: previous },
            after: { defaultCompanyId: companyId },
          }),
        ];
  }
}
