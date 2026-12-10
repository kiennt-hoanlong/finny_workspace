import { Injectable } from '@nestjs/common';
import { CompanyRole, Prisma, UserStatus } from '@prisma/client';
import { ENotificationKind, INotificationPayloads } from '../notifications/notification-kinds';
import { chooseRoleRecipients } from '../notifications/notification-recipients.rules';
import { NotificationsService } from '../notifications/notifications.service';
import { PartnerLinksService } from './partner-links.service';

type TClient = Prisma.TransactionClient;

type TMisaReminderKind =
  | typeof ENotificationKind.PartnerMergeMisaReminder
  | typeof ENotificationKind.PartnerCodeChangeMisaReminder;

export interface IMergeMisaReminderFacts {
  suggestionId: string;
  /** The companies whose MISA ledger holds either partner, as the merge stored them. */
  companyIds: readonly string[];
  mergedCode: string;
  keptCode: string;
}

export interface ICodeChangeMisaReminderFacts {
  changeId: string;
  /** The companies whose MISA ledger holds the partner, as the request stored them. */
  companyIds: readonly string[];
  oldCode: string;
  newCode: string;
  submittedById: string;
}

/** Who a reminder names and goes to. */
interface IMisaAudience {
  companyNames: string[];
  chiefAccountantIds: string[];
}

const groupByCompany = (
  rows: readonly { companyId: string; userId: string }[],
): Map<string, string[]> => {
  const byCompany = new Map<string, string[]>();
  rows.forEach(({ companyId, userId }) => {
    byCompany.set(companyId, [...(byCompany.get(companyId) ?? []), userId]);
  });
  return byCompany;
};

/**
 * FIN-03 QT-13.7 c and QT-25 d: a merge confirmed, or a new code that took effect, is to be done
 * in MISA too, where each company keeps its own ledger. Finny reminds of it once, never again,
 * and does not follow it up (QT-25 e). The reminder names those companies and goes to the chief
 * accountant of each, chosen as FIN-04 QT-44 says; a code change's goes to its submitter too,
 * unless their account is locked (QT-24.1 e). One message a person. By email until Lark is
 * connected: recorded in the transaction of what it reminds of, sent once that is saved.
 */
@Injectable()
export class PartnerMisaRemindersService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly links: PartnerLinksService,
  ) {}

  /** "Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125". */
  async recordMerge(tx: TClient, facts: IMergeMisaReminderFacts): Promise<string[]> {
    const { companyNames, chiefAccountantIds } = await this.loadAudience(tx, facts.companyIds);
    return this.record(tx, ENotificationKind.PartnerMergeMisaReminder, chiefAccountantIds, {
      companyNames,
      mergedCode: facts.mergedCode,
      keptCode: facts.keptCode,
      link: this.links.mergeSuggestion(facts.suggestionId),
    });
  }

  /** "Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200" (UC 4.10 step 8, 8a). */
  async recordCodeChange(tx: TClient, facts: ICodeChangeMisaReminderFacts): Promise<string[]> {
    const { companyNames, chiefAccountantIds } = await this.loadAudience(tx, facts.companyIds);
    const submitter = await tx.user.findFirst({
      where: { id: facts.submittedById, status: UserStatus.ACTIVE },
      select: { id: true },
    });
    const recipientIds = [
      ...new Set([...(submitter ? [submitter.id] : []), ...chiefAccountantIds]),
    ];
    return this.record(tx, ENotificationKind.PartnerCodeChangeMisaReminder, recipientIds, {
      companyNames,
      oldCode: facts.oldCode,
      newCode: facts.newCode,
      link: this.links.codeChange(facts.changeId),
    });
  }

  dispatch(noticeIds: readonly string[]): void {
    noticeIds.forEach((noticeId) => {
      this.notifications.dispatch(noticeId);
    });
  }

  /** The companies by name, in the order stored, and the chief accountants of each (QT-44). */
  private async loadAudience(tx: TClient, companyIds: readonly string[]): Promise<IMisaAudience> {
    const companies = await tx.company.findMany({
      where: { id: { in: [...companyIds] } },
      select: { id: true, name: true },
    });
    const holders = await tx.userCompanyRole.findMany({
      where: {
        role: { in: [CompanyRole.CHIEF_ACCOUNTANT, CompanyRole.CEO] },
        user: { status: UserStatus.ACTIVE },
      },
      select: { userId: true, companyId: true, role: true },
      orderBy: { userId: 'asc' },
    });
    const root = await tx.company.findFirst({
      where: { parentCompanyId: null },
      select: { id: true },
    });
    const names = new Map(companies.map(({ id, name }) => [id, name]));
    return {
      companyNames: companyIds.flatMap((id) => names.get(id) ?? []),
      chiefAccountantIds: chooseRoleRecipients({
        companyIds,
        holdersByCompany: groupByCompany(
          holders.filter(({ role }) => role === CompanyRole.CHIEF_ACCOUNTANT),
        ),
        directorsByCompany: groupByCompany(holders.filter(({ role }) => role === CompanyRole.CEO)),
        rootCompanyId: root?.id ?? '',
      }),
    };
  }

  private record<K extends TMisaReminderKind>(
    tx: TClient,
    kind: K,
    recipientIds: readonly string[],
    payload: INotificationPayloads[K],
  ): Promise<string[]> {
    return Promise.all(
      recipientIds.map((recipientUserId) =>
        this.notifications.record(tx, { kind, recipientUserId, payload }),
      ),
    );
  }
}
