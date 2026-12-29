import { ECashFlowIndicatorSource, EJournalNoticeCode, IJournalNotice } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  cashFlowGroupKey,
  ICashFlowMapping,
  JournalCashFlowService,
} from './journal-cash-flow.service';

type TTx = Prisma.TransactionClient;

/** A group of cash lines an accountant chose the indicator of, or split, before the amendment. */
export interface IChosenCashFlowGroup {
  key: string;
  journalLineId: string;
  groupNo: number;
  /** The account of the cash line (111, 112, 113) it belongs to. */
  cashAccountId: string;
  contraAccountIds: string[];
  contraPartnerId: string | null;
  /** Of every part. */
  amount: number;
  isSplit: boolean;
}

/** What the rebuild of the cash lines does with each group chosen by hand (5.4 step 10). */
export interface IAmendedCashFlowPlan {
  resetGroups: Set<string>;
  untouchedGroups: Set<string>;
  notices: IJournalNotice[];
}

const isSameList = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((id, index) => id === b[index]);

/**
 * QT-78 g and M-10 for an amendment: a cash line keeps the indicator an accountant chose while its
 * cash account and its contra accounts stay the same; a split stays as it is while its amount does
 * too, and goes back to the mapping otherwise, with `CASH_FLOW_SPLIT_RESET`.
 */
@Injectable()
export class JournalAmendCashFlowService {
  constructor(private readonly cashFlow: JournalCashFlowService) {}

  /** Step 6: read before the lines change, since a cash line goes with its journal line. */
  async readChosenGroups(tx: TTx, entryId: string): Promise<IChosenCashFlowGroup[]> {
    const rows = await tx.cashFlowLine.findMany({
      where: { journalEntryId: entryId },
      orderBy: [{ journalLineId: 'asc' }, { groupNo: 'asc' }, { partNo: 'asc' }],
      select: {
        journalLineId: true,
        groupNo: true,
        partNo: true,
        source: true,
        amount: true,
        contraAccountIds: true,
        contraPartnerId: true,
        journalLine: { select: { accountId: true } },
      },
    });
    const groups = new Map<string, IChosenCashFlowGroup>();
    const chosenKeys = new Set<string>();
    rows.forEach((row) => {
      const key = cashFlowGroupKey(row.journalLineId, row.groupNo);
      if (row.source === ECashFlowIndicatorSource.Accountant) {
        chosenKeys.add(key);
      }
      const group = groups.get(key);
      groups.set(
        key,
        group === undefined
          ? {
              key,
              journalLineId: row.journalLineId,
              groupNo: row.groupNo,
              cashAccountId: row.journalLine.accountId,
              contraAccountIds: row.contraAccountIds,
              contraPartnerId: row.contraPartnerId,
              amount: row.amount.toNumber(),
              isSplit: false,
            }
          : { ...group, amount: group.amount + row.amount.toNumber(), isSplit: true },
      );
    });
    return [...groups.values()].filter(({ key, isSplit }) => isSplit || chosenKeys.has(key));
  }

  /** Step 10: once the lines are written, before the cash lines are built again. */
  async plan(
    tx: TTx,
    companyId: string,
    entry: ICashFlowMapping & { id: string },
    chosen: readonly IChosenCashFlowGroup[],
  ): Promise<IAmendedCashFlowPlan> {
    const plan: IAmendedCashFlowPlan = {
      resetGroups: new Set(),
      untouchedGroups: new Set(),
      notices: [],
    };
    if (chosen.length === 0) {
      return plan;
    }
    const lines = await tx.journalEntryLine.findMany({
      where: { journalEntryId: entry.id },
      orderBy: { lineNo: 'asc' },
      select: {
        id: true,
        lineNo: true,
        pairNo: true,
        accountId: true,
        account: { select: { code: true } },
        debit: true,
        credit: true,
        partnerId: true,
      },
    });
    // The groups as the mapping makes them: a choice changes the indicator, never the grouping.
    const groups = await this.cashFlow.compose(
      tx,
      companyId,
      lines.map((line) => ({
        lineNo: line.lineNo,
        pairNo: line.pairNo,
        accountId: line.accountId,
        accountCode: line.account.code,
        debit: line.debit.toNumber(),
        credit: line.credit.toNumber(),
        partnerId: line.partnerId,
      })),
      entry,
      [],
    );
    chosen.forEach((before) => {
      const line = lines.find(({ id }) => id === before.journalLineId);
      // A deleted line took its cash lines with it.
      if (line === undefined) return;
      const after = groups.find(
        ({ cashLineNo, groupNo }) => cashLineNo === line.lineNo && groupNo === before.groupNo,
      );
      const hasSameAccounts =
        after !== undefined &&
        line.accountId === before.cashAccountId &&
        isSameList(after.contraAccountIds, before.contraAccountIds) &&
        after.contraPartnerId === before.contraPartnerId;
      if (before.isSplit && hasSameAccounts && after.amount === before.amount) {
        plan.untouchedGroups.add(before.key);
        return;
      }
      if (hasSameAccounts && !before.isSplit) return;
      plan.resetGroups.add(before.key);
      if (before.isSplit) {
        plan.notices.push({ code: EJournalNoticeCode.CashFlowSplitReset, lineNo: line.lineNo });
      }
    });
    return plan;
  }
}
