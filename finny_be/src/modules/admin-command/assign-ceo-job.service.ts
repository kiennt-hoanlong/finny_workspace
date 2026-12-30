import { ECompanyRole } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAdminCommandResult, IAdminCommandSubject } from './admin-command-job';
import { RoleChangeService } from './role-change.service';

/** Gives the director role, which nobody gives on screen (FIN-01 QT-45.3 d, QT-48 d). */
@Injectable()
export class AssignCeoJobService {
  readonly canAddAccount = false;

  constructor(private readonly roles: RoleChangeService) {}

  prepare() {
    return Promise.resolve((tx: Prisma.TransactionClient, subject: IAdminCommandSubject) =>
      this.save(tx, subject),
    );
  }

  private async save(
    tx: Prisma.TransactionClient,
    subject: IAdminCommandSubject,
  ): Promise<IAdminCommandResult> {
    const { account, companies, removals } = subject;
    await this.roles.assertAllowed(tx, subject, ECompanyRole.Ceo);
    const changed = await this.roles.apply(tx, {
      userId: account.id,
      held: account.roles,
      removals,
      companies,
      given: ECompanyRole.Ceo,
    });
    return { account, ...changed, clearedEmails: [], password: null };
  }
}
