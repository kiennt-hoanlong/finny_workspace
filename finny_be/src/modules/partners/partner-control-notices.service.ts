import { Injectable } from '@nestjs/common';
import { CompanyRole, Prisma, UserStatus } from '@prisma/client';
import {
  ENotificationKind,
  INotificationPayloads,
  IPartnerMergedControlNotice,
} from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { PartnerLinksService } from './partner-links.service';

type TControlKind =
  | typeof ENotificationKind.PartnerMergedControl
  | typeof ENotificationKind.PartnerCodeChangedControl
  | typeof ENotificationKind.PartnerBankAccountControl;

/** A bank account moved by a merge, as the plan of the merge holds it. */
export interface IMovedAccount {
  bankId: string;
  /** The bank typed in at "Ngân hàng nước ngoài" (QT-27.1 d), named instead of the row. */
  foreignBankName: string | null;
  accountNo: string;
}

export interface IMergedControlFacts {
  /** The suggestion confirmed: its page shows the merge, and its verification note. */
  suggestionId: string;
  actorId: string;
  mergedAt: Date;
  merged: IPartnerMergedControlNotice['merged'];
  kept: IPartnerMergedControlNotice['kept'];
  movedAccounts: readonly IMovedAccount[];
  /** The two partners had different tax codes or ID numbers (QT-13.2 a). */
  isIdentityMismatch: boolean;
}

export interface ICodeChangedControlFacts {
  actorId: string;
  changedAt: Date;
  oldCode: string;
  newCode: string;
  partnerName: string;
  companyName: string;
}

export interface IBankAccountControlFacts {
  /** `null`: the system. */
  actorId: string | null;
  changedAt: Date;
  partnerId: string;
  addedAccountId: string | null;
  /** The default account before the change and after it. */
  defaultBeforeId: string | null;
  defaultAfterId: string | null;
}

/** QT-32 c: an account is named by its last 4 digits, never in full. */
const lastDigits = (accountNo: string): string => accountNo.slice(-4);

/**
 * FIN-03 QT-32: the control notices of what is sensitive about partners, by email until Lark is
 * connected. Every active holder of the CEO role, at any company, gets one each: today the CEO of
 * Hoàn Long and the director of Mindra. They are recorded in the transaction of what they report;
 * `dispatch` sends them once it is saved.
 */
@Injectable()
export class PartnerControlNoticesService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly links: PartnerLinksService,
  ) {}

  /**
   * QT-32 d: "Đã gộp DT00131 vào DT00125", and each account moved by its bank and last digits. A
   * merge of differing identities is marked, with the link to its page and never its note
   * (QT-13.7 b).
   */
  async recordMerged(tx: Prisma.TransactionClient, facts: IMergedControlFacts): Promise<string[]> {
    const banks = await tx.bank.findMany({
      where: { id: { in: facts.movedAccounts.map(({ bankId }) => bankId) } },
      select: { id: true, shortName: true },
    });
    const bankNames = new Map(banks.map(({ id, shortName }) => [id, shortName]));
    return this.recordForDirectors(tx, ENotificationKind.PartnerMergedControl, {
      actorName: await this.nameOf(tx, facts.actorId),
      mergedAt: facts.mergedAt.toISOString(),
      merged: facts.merged,
      kept: facts.kept,
      movedAccounts: facts.movedAccounts.map(({ bankId, foreignBankName, accountNo }) => ({
        bank: foreignBankName ?? bankNames.get(bankId) ?? '',
        lastDigits: lastDigits(accountNo),
      })),
      identityMismatch: facts.isIdentityMismatch
        ? { link: this.links.mergeSuggestion(facts.suggestionId) }
        : null,
    });
  }

  /** QT-32 b: the code change took effect, the last step approved by `actorId`. */
  async recordCodeChanged(
    tx: Prisma.TransactionClient,
    { actorId, changedAt, ...change }: ICodeChangedControlFacts,
  ): Promise<string[]> {
    return this.recordForDirectors(tx, ENotificationKind.PartnerCodeChangedControl, {
      ...change,
      actorName: await this.nameOf(tx, actorId),
      changedAt: changedAt.toISOString(),
    });
  }

  /**
   * QT-27.3: an account added, or another default one, chosen or taken over (QT-07). Only for a
   * partner with posted entries, which the caller asked FIN-13; `[]` when neither changed.
   */
  async recordBankAccountChanged(
    tx: Prisma.TransactionClient,
    facts: IBankAccountControlFacts,
  ): Promise<string[]> {
    const { addedAccountId, defaultAfterId } = facts;
    const isDefaultChanged = facts.defaultBeforeId !== defaultAfterId;
    if (addedAccountId === null && !isDefaultChanged) {
      return [];
    }
    const partner = await tx.partner.findUniqueOrThrow({
      where: { id: facts.partnerId },
      select: {
        code: true,
        name: true,
        bankAccounts: {
          where: { id: { in: [addedAccountId, defaultAfterId].flatMap((id) => id ?? []) } },
          select: {
            id: true,
            accountNo: true,
            foreignBankName: true,
            bank: { select: { shortName: true } },
          },
        },
      },
    });
    const nameAccount = (id: string | null) => {
      const account = partner.bankAccounts.find((row) => row.id === id);
      return account === undefined
        ? null
        : {
            bank: account.foreignBankName ?? account.bank.shortName,
            lastDigits: lastDigits(account.accountNo),
          };
    };
    return this.recordForDirectors(tx, ENotificationKind.PartnerBankAccountControl, {
      actorName: facts.actorId === null ? 'Finny' : await this.nameOf(tx, facts.actorId),
      changedAt: facts.changedAt.toISOString(),
      partner: { code: partner.code, name: partner.name },
      added: nameAccount(addedAccountId),
      isDefaultChanged,
      defaultAccount: nameAccount(defaultAfterId),
    });
  }

  dispatch(noticeIds: readonly string[]): void {
    noticeIds.forEach((noticeId) => {
      this.notifications.dispatch(noticeId);
    });
  }

  private async recordForDirectors<K extends TControlKind>(
    tx: Prisma.TransactionClient,
    kind: K,
    payload: INotificationPayloads[K],
  ): Promise<string[]> {
    // One notice a person, however many companies they direct (QT-32 a).
    const directors = await tx.userCompanyRole.findMany({
      where: { role: CompanyRole.CEO, user: { status: UserStatus.ACTIVE } },
      select: { userId: true },
      distinct: ['userId'],
      orderBy: { userId: 'asc' },
    });
    return Promise.all(
      directors.map(({ userId }) =>
        this.notifications.record(tx, { kind, recipientUserId: userId, payload }),
      ),
    );
  }

  private async nameOf(tx: Prisma.TransactionClient, userId: string): Promise<string> {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } });
    return user.name;
  }
}
