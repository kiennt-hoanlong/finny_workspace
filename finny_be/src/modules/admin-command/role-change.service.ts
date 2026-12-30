import { EAuditAction, EAuditModule, EAuditObjectType, ECompanyRole } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, SessionEndReason } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { CustodianNoticesService } from '../custodians/custodian-notices.service';
import { composeAssignmentKey } from '../roles/role-assignments.service';
import { findRoleNames } from '../roles/role-names';
import { SessionsService } from '../sessions/sessions.service';
import { composeUserEntry } from '../users/user-audit';
import { IRecoveryAccount, UserRecoveryService } from '../users/user-recovery.service';
import { UsersService } from '../users/users.service';
import { IAdminCommandSubject, IRoleRemoval } from './admin-command-job';
import { AdminCommandStop } from './admin-command.report';
import { INamedCompany } from './admin-command.rules';
import { decideRoleJob, isGuardedRole, listRemainingRoles, TGivenRole } from './role-job.rules';

export interface IRoleChange {
  userId: string;
  /** Every role held before. */
  held: IRecoveryAccount['roles'];
  removals: IRoleRemoval[];
  companies: INamedCompany[];
  given: TGivenRole;
}

/**
 * What giving the administrator role and giving the director role share (FIN-01 Bảng 3.4): the
 * rules, the roles taken away, the role given at each company. Uses only `tx`: it runs inside the
 * serializable transaction of the command.
 */
@Injectable()
export class RoleChangeService {
  constructor(
    private readonly recovery: UserRecoveryService,
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly custodians: CustodianNoticesService,
  ) {}

  /** Stops the command when a rule refuses. */
  async assertAllowed(
    tx: Prisma.TransactionClient,
    { command, account, companies, removals }: IAdminCommandSubject,
    given: TGivenRole,
  ): Promise<void> {
    const dualRoleCompanies = await tx.company.findMany({
      where: { allowDualRoles: true },
      select: { id: true },
    });
    const refusals = decideRoleJob({
      given,
      account,
      companies,
      removals,
      lastHeld: await this.findLastHeld(tx, account.id, removals),
      otherAdministratorCompanyIds:
        given === ECompanyRole.CompanyAdmin
          ? await this.recovery.findCompaniesWithOtherHolder(
              tx,
              ECompanyRole.CompanyAdmin,
              companies.map(({ id }) => id),
              account.id,
            )
          : [],
      areAdminsUnavailable: command.adminsUnavailable !== null,
      dualRoleCompanyIds: dualRoleCompanies.map(({ id }) => id),
      roleNames: await findRoleNames(tx),
    });
    if (refusals.length > 0) {
      throw new AdminCommandStop(refusals);
    }
  }

  /** QT-11: an inactive company may lose its last administrator or director (QT-11 c). */
  private async findLastHeld(
    tx: Prisma.TransactionClient,
    userId: string,
    removals: IRoleRemoval[],
  ): Promise<IRoleRemoval[]> {
    const lastHeld: IRoleRemoval[] = [];
    for (const removal of removals) {
      const { company, role } = removal;
      if (company.isActive && isGuardedRole(role)) {
        const others = await this.recovery.findCompaniesWithOtherHolder(
          tx,
          role,
          [company.id],
          userId,
        );
        if (others.length === 0) {
          lastHeld.push(removal);
        }
      }
    }
    return lastHeld;
  }

  /** The audit lines are those a change on screen writes, one for each company and direction. */
  async apply(
    tx: Prisma.TransactionClient,
    change: IRoleChange,
  ): Promise<{ auditEntries: IAuditEntry[]; noticeIds: string[] }> {
    const { userId, held, removals, companies, given } = change;
    await tx.userCompanyRole.deleteMany({
      where: {
        userId,
        OR: removals.map(({ company, role }) => ({ companyId: company.id, role })),
      },
    });
    await tx.userCompanyRole.createMany({
      // Nobody of Finny gave it: the audit line says who ran the command.
      data: companies.map(({ id }) => ({
        userId,
        companyId: id,
        role: given,
        assignedById: null,
      })),
    });
    const auditEntries = [
      ...this.composeRemovalEntries(change),
      ...this.composeAssignmentEntries(change),
    ];
    if (listRemainingRoles(held, removals).length === 0) {
      auditEntries.push(...(await this.fillDefaultCompany(tx, userId, companies)));
    }
    await this.sessions.endAllOf(
      userId,
      { reason: SessionEndReason.ROLE_CHANGED, endedById: null },
      tx,
    );
    const names = await findRoleNames(tx);
    const noticeIds: string[] = [];
    for (const { company, role } of removals) {
      noticeIds.push(
        ...(await this.custodians.recordRoleRemoved(
          tx,
          userId,
          company.id,
          names.get(role) ?? role,
        )),
      );
    }
    return { auditEntries, noticeIds };
  }

  private composeRemovalEntries({ userId, held, removals }: IRoleChange): IAuditEntry[] {
    const companyIds = [...new Set(removals.map(({ company }) => company.id))];
    const remaining = listRemainingRoles(held, removals);
    return companyIds.map((companyId) => ({
      action: EAuditAction.Delete,
      objectType: EAuditObjectType.UserCompanyRole,
      module: EAuditModule.Fin01,
      objectId: composeAssignmentKey(userId, companyId),
      companyId,
      before: {
        userId,
        companyId,
        roles: rolesAt(held, companyId),
        // The history of the user tells it from here: a deletion keeps no `after`.
        removedRoles: removals
          .filter(({ company }) => company.id === companyId)
          .map(({ role }) => role),
      },
      after: { userId, companyId, roles: rolesAt(remaining, companyId) },
    }));
  }

  private composeAssignmentEntries({
    userId,
    held,
    removals,
    companies,
    given,
  }: IRoleChange): IAuditEntry[] {
    const remaining = listRemainingRoles(held, removals);
    return companies.map(({ id: companyId }) => ({
      action: EAuditAction.Create,
      objectType: EAuditObjectType.UserCompanyRole,
      module: EAuditModule.Fin01,
      objectId: composeAssignmentKey(userId, companyId),
      companyId,
      before: { userId, companyId, roles: rolesAt(remaining, companyId) },
      after: {
        userId,
        companyId,
        roles: [...rolesAt(remaining, companyId), given],
        // The history of the user tells them from here: a creation keeps no `before`.
        assignedRoles: [given],
      },
    }));
  }

  /** QT-08 c, as a first role given on screen does; only an active company is worked in. */
  private async fillDefaultCompany(
    tx: Prisma.TransactionClient,
    userId: string,
    companies: INamedCompany[],
  ): Promise<IAuditEntry[]> {
    const company = companies.find(({ isActive }) => isActive);
    if (!company) {
      return [];
    }
    const previous = await this.users.setDefaultCompany(tx, userId, company.id);
    return previous === company.id
      ? []
      : [
          composeUserEntry(EAuditAction.Update, userId, {
            relatedCompanyIds: [company.id],
            before: { defaultCompanyId: previous },
            after: { defaultCompanyId: company.id },
          }),
        ];
  }
}

const rolesAt = (roles: IRecoveryAccount['roles'], companyId: string): ECompanyRole[] =>
  roles.filter((held) => held.companyId === companyId).map(({ role }) => role);
