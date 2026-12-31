import { ECompanyRole } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CompanyRole, Prisma } from '@prisma/client';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import {
  chooseCatalogueRecipients,
  chooseCompanyRecipients,
  chooseCompanyStatusRecipients,
  chooseControlRecipients,
  chooseRoleRecipients,
} from './notification-recipients.rules';
import {
  chooseOtherCompanyDirectors,
  choosePeriodReopenRecipients,
  chooseRelockRecipients,
} from './period-recipients.rules';

/**
 * Who a control notice goes to (FIN-01 Bảng 3.3a). Only directors who are active (QT-10 b) are
 * told, and never the person the notice is about (QT-46.7). Every method reads through the
 * transaction of the change, so the recipients are those of the moment it is saved.
 */
@Injectable()
export class ControlRecipientsService {
  /** A change to an account: by the roles its owner holds. Empty when none of the seven. */
  async findForAccountChange(tx: Prisma.TransactionClient, subjectId: string): Promise<string[]> {
    const roles = await tx.userCompanyRole.findMany({
      where: { userId: subjectId },
      select: { companyId: true, role: true },
    });
    return chooseControlRecipients({
      subject: { id: subjectId, roles },
      directorsByCompany: await this.findDirectors(tx),
      rootCompanyId: await this.findRootCompanyId(tx),
    });
  }

  /**
   * A new account (QT-02 b): the directors of the root company; while it has no active one, the
   * directors of the other companies (FIN-04 QT-35 b (v1.28)).
   */
  async findForNewAccount(tx: Prisma.TransactionClient): Promise<string[]> {
    const directors = await this.findDirectors(tx);
    const ofRoot = directors.get(await this.findRootCompanyId(tx)) ?? [];
    return ofRoot.length > 0 ? [...ofRoot] : [...new Set([...directors.values()].flat())];
  }

  /**
   * What is only reported about a director (Bảng 3.3a: a removed temporary lock, a changed name):
   * one director in the order of QT-26.1c b. Empty when the person holds no director role.
   */
  async findForDirectorChange(tx: Prisma.TransactionClient, subjectId: string): Promise<string[]> {
    const held = await tx.userCompanyRole.findMany({
      where: { userId: subjectId, role: CompanyRole.CEO },
      select: { companyId: true, role: true },
    });
    if (held.length === 0) {
      return [];
    }
    return chooseControlRecipients({
      subject: { id: subjectId, roles: held },
      directorsByCompany: await this.findDirectors(tx),
      rootCompanyId: await this.findRootCompanyId(tx),
    });
  }

  /** An emergency lock (QT-10a c): the directors of every company, whoever of them pressed it. */
  async findForEmergencyLock(tx: Prisma.TransactionClient, subjectId: string): Promise<string[]> {
    const everyDirector = [...(await this.findDirectors(tx)).values()].flat();
    return [...new Set(everyDirector)].filter((id) => id !== subjectId);
  }

  /** The administration command (QT-48b d): every director but the one the document is about. */
  async findForAdminCommand(tx: Prisma.TransactionClient, subjectId: string): Promise<string[]> {
    return (await this.findEveryDirector(tx)).filter((id) => id !== subjectId);
  }

  /** A role given or removed on screen (Bảng 3.3a, the rows of 4.9): by that role. */
  async findForRoleAssignment(
    tx: Prisma.TransactionClient,
    subjectId: string,
    companyId: string,
    role: ECompanyRole,
  ): Promise<string[]> {
    return chooseControlRecipients({
      subject: { id: subjectId, roles: [{ companyId, role }] },
      directorsByCompany: await this.findDirectors(tx),
      rootCompanyId: await this.findRootCompanyId(tx),
    });
  }

  /**
   * A change at one company: its chief accountant, legal representative, dual roles, a
   * department head. `excludedIds` are the people the notice is about.
   */
  async findForCompanyChange(
    tx: Prisma.TransactionClient,
    companyId: string,
    excludedIds: string[],
  ): Promise<string[]> {
    return chooseCompanyRecipients({
      companyId,
      excludedIds,
      directorsByCompany: await this.findDirectors(tx),
      rootCompanyId: await this.findRootCompanyId(tx),
    });
  }

  /** A company deactivated or reactivated (QT-16.1 d). */
  async findForCompanyStatus(tx: Prisma.TransactionClient, companyId: string): Promise<string[]> {
    return chooseCompanyStatusRecipients({
      directorsByCompany: await this.findDirectors(tx),
      chiefAccountantIds: await this.findActiveHolders(tx, companyId, CompanyRole.CHIEF_ACCOUNTANT),
    });
  }

  /** A change to an accounting catalogue entry (FIN-02 Bảng 3.1 rows 9, 10, QT-84 j). */
  async findForCatalogueChange(
    tx: Prisma.TransactionClient,
    companyId: string | null,
    actorId: string,
  ): Promise<string[]> {
    return chooseCatalogueRecipients({
      companyId,
      actorId,
      directorsByCompany: await this.findDirectors(tx),
      rootCompanyId: await this.findRootCompanyId(tx),
    });
  }

  /**
   * FIN-04 QT-44: a message to the chief accountant of a company. While nobody active holds the
   * role there, its director, or the root's.
   */
  async findChiefAccountants(tx: Prisma.TransactionClient, companyId: string): Promise<string[]> {
    return this.findRoleHolders(tx, companyId, CompanyRole.CHIEF_ACCOUNTANT);
  }

  /** The same for the administrators of a company (FIN-13 Bảng 3.1 row 17). */
  async findAdministrators(tx: Prisma.TransactionClient, companyId: string): Promise<string[]> {
    return this.findRoleHolders(tx, companyId, CompanyRole.COMPANY_ADMIN);
  }

  /**
   * FIN-01 Bảng 3.3c: the active administrators of a company, asked to give someone a role. The
   * table leaves nobody out and names nobody in their place.
   */
  async findRoleGivers(tx: Prisma.TransactionClient, companyId: string): Promise<string[]> {
    return this.findActiveHolders(tx, companyId, CompanyRole.COMPANY_ADMIN);
  }

  /**
   * FIN-02 QT-84 b, Bảng 3.1 dòng 14: a CEO option of a company changed. Every active CEO and
   * chief accountant of the company, the CEO who changed it included.
   */
  async findForCeoOption(tx: Prisma.TransactionClient, companyId: string): Promise<string[]> {
    const holders = await tx.userCompanyRole.findMany({
      where: {
        companyId,
        role: { in: [CompanyRole.CEO, CompanyRole.CHIEF_ACCOUNTANT] },
        user: ACTIVE_USER_WHERE,
      },
      orderBy: { userId: 'asc' },
      select: { userId: true },
    });
    return [...new Set(holders.map(({ userId }) => userId))];
  }

  /**
   * FIN-02 Bảng 3.1 dòng 3 and 19: who a reopening is reported to, and who is asked to lock the
   * period again. `openerId` is the opener, or the requester of a confirmed request.
   */
  async findForPeriodReopen(
    tx: Prisma.TransactionClient,
    companyId: string,
    openerId: string,
  ): Promise<{ control: string[]; relock: string[] }> {
    const input = {
      companyId,
      openerId,
      chiefAccountantIds: await this.findActiveHolders(tx, companyId, CompanyRole.CHIEF_ACCOUNTANT),
      directorsByCompany: await this.findDirectors(tx),
      rootCompanyId: await this.findRootCompanyId(tx),
    };
    return {
      control: choosePeriodReopenRecipients(input),
      relock: chooseRelockRecipients(input),
    };
  }

  /** FIN-02 Bảng 3.1 dòng 27: the CEO of the other company, never `excludedIds` (QT-84 g). */
  async findOtherCompanyDirectors(
    tx: Prisma.TransactionClient,
    companyId: string,
    excludedIds: string[],
  ): Promise<string[]> {
    return chooseOtherCompanyDirectors({
      companyId,
      excludedIds,
      directorsByCompany: await this.findDirectors(tx),
      rootCompanyId: await this.findRootCompanyId(tx),
    });
  }

  /**
   * FIN-04 "Tin do FIN-04 gửi" dòng 6, a Lark link changed or removed: the directors of every
   * company where the user holds a role, or of the root company when they hold none; never the
   * user. When that leaves nobody, the next in the order of QT-35 b.
   */
  async findForLarkLinkChange(tx: Prisma.TransactionClient, subjectId: string): Promise<string[]> {
    const held = await tx.userCompanyRole.findMany({
      where: { userId: subjectId },
      orderBy: { company: { code: 'asc' } },
      select: { companyId: true },
    });
    const rootCompanyId = await this.findRootCompanyId(tx);
    const companyIds = held.length > 0 ? held.map(({ companyId }) => companyId) : [rootCompanyId];
    const directorsByCompany = await this.findDirectors(tx);
    const told = companyIds
      .flatMap((companyId) => directorsByCompany.get(companyId) ?? [])
      .filter((id) => id !== subjectId);
    if (told.length > 0) {
      return [...new Set(told)];
    }
    return chooseCompanyRecipients({
      companyId: companyIds[0] ?? rootCompanyId,
      excludedIds: [subjectId],
      directorsByCompany,
      rootCompanyId,
    });
  }

  /**
   * FIN-01 QT-23.3 c: the active accountants and chief accountants of a company, about someone
   * leaving with an advance. Never that person; with nobody else, the directors (QT-46.7).
   */
  async findAccountants(
    tx: Prisma.TransactionClient,
    companyId: string,
    subjectId: string | null,
  ): Promise<string[]> {
    const roles = [CompanyRole.ACCOUNTANT, CompanyRole.CHIEF_ACCOUNTANT];
    return (await this.findOthersOrDirectors(tx, companyId, roles, subjectId)).recipientIds;
  }

  /** FIN-01 QT-23.4a d: the administrators, about someone back at work; the same way. */
  async findUnlockers(
    tx: Prisma.TransactionClient,
    companyId: string,
    subjectId: string,
  ): Promise<{ recipientIds: string[]; isInPlace: boolean }> {
    return this.findOthersOrDirectors(tx, companyId, [CompanyRole.COMPANY_ADMIN], subjectId);
  }

  /** Every active director: a change to what the whole group shares (QT-40 d, QT-24). */
  async findEveryDirector(tx: Prisma.TransactionClient): Promise<string[]> {
    return [...new Set([...(await this.findDirectors(tx)).values()].flat())];
  }

  private async findRoleHolders(
    tx: Prisma.TransactionClient,
    companyId: string,
    role: CompanyRole,
  ): Promise<string[]> {
    return chooseRoleRecipients({
      companyIds: [companyId],
      holdersByCompany: new Map([[companyId, await this.findActiveHolders(tx, companyId, role)]]),
      directorsByCompany: await this.findDirectors(tx),
      rootCompanyId: await this.findRootCompanyId(tx),
    });
  }

  /** QT-46.7 a b: `isInPlace` when a director hears instead of the roles. */
  private async findOthersOrDirectors(
    tx: Prisma.TransactionClient,
    companyId: string,
    roles: readonly CompanyRole[],
    subjectId: string | null,
  ): Promise<{ recipientIds: string[]; isInPlace: boolean }> {
    const holders = new Set<string>();
    for (const role of roles) {
      (await this.findActiveHolders(tx, companyId, role)).forEach((id) => holders.add(id));
    }
    const others = [...holders].filter((id) => id !== subjectId);
    if (others.length > 0) {
      return { recipientIds: others, isInPlace: false };
    }
    const subjects = subjectId === null ? [] : [subjectId];
    return {
      recipientIds: await this.findForCompanyChange(tx, companyId, subjects),
      isInPlace: true,
    };
  }

  private async findActiveHolders(
    tx: Prisma.TransactionClient,
    companyId: string,
    role: CompanyRole,
  ): Promise<string[]> {
    const holders = await tx.userCompanyRole.findMany({
      where: { companyId, role, user: ACTIVE_USER_WHERE },
      orderBy: { userId: 'asc' },
      select: { userId: true },
    });
    return holders.map(({ userId }) => userId);
  }

  private async findDirectors(tx: Prisma.TransactionClient): Promise<Map<string, string[]>> {
    const directors = await tx.userCompanyRole.findMany({
      where: { role: CompanyRole.CEO, user: ACTIVE_USER_WHERE },
      orderBy: [{ company: { code: 'asc' } }, { userId: 'asc' }],
      select: { companyId: true, userId: true },
    });
    const byCompany = new Map<string, string[]>();
    directors.forEach(({ companyId, userId }) => {
      byCompany.set(companyId, [...(byCompany.get(companyId) ?? []), userId]);
    });
    return byCompany;
  }

  private async findRootCompanyId(tx: Prisma.TransactionClient): Promise<string> {
    const root = await tx.company.findFirstOrThrow({
      where: { parentCompanyId: null },
      select: { id: true },
    });
    return root.id;
  }
}
