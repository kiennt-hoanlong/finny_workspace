import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { documentKeyOf } from './journal-batch.rules';
import type { TSavedEntry } from './journal-entry-saved';
import { INumberingLookup } from './journal-numbering.rules';
import {
  ILineReferences,
  INumberingAsk,
  IPostingAccount,
  IPostingPeriod,
  IPostingVoucherType,
  LedgerCatalogService,
} from './ledger-catalog.service';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** What the catalogues said of all the drafts under their locks (data-design 5.2 step 3). */
export interface IBatchFacts {
  /** By id, open or not. */
  periods: ReadonlyMap<string, IPostingPeriod>;
  /** `companies.firstPeriodStart`. */
  firstPeriodStart: string | null;
  accounts: ReadonlyMap<string, IPostingAccount>;
  references: ILineReferences;
  voucherTypes: ReadonlyMap<string, IPostingVoucherType | null>;
  /** The codes of the drafts' currencies that are in use. */
  activeCurrencies: ReadonlySet<string>;
  /** By posting date. */
  entryNumbering: ReadonlyMap<string, INumberingLookup>;
  /** By `documentKeyOf`. */
  documentNumbering: ReadonlyMap<string, INumberingLookup>;
}

/** One read of each catalogue for every draft of a batch, whatever their number. */
@Injectable()
export class JournalBatchFactsService {
  constructor(private readonly catalog: LedgerCatalogService) {}

  /** In the order of D-01: periods, accounts, fund sources, numbering rules. */
  async lock(tx: TTx, companyId: string, drafts: readonly TSavedEntry[]): Promise<IBatchFacts> {
    const periods = await this.catalog.lockPeriods(
      tx,
      companyId,
      uniqueIds(drafts.map(({ periodId }) => periodId)),
    );
    const lines = drafts.flatMap((draft) => draft.lines);
    const accounts = await this.catalog.readAccounts(
      tx,
      companyId,
      uniqueIds(lines.map(({ accountId }) => accountId)),
      { lock: true },
    );
    const cashSourceIds = uniqueIds(lines.map(({ fundSourceId }) => fundSourceId));
    await this.catalog.lockCashSources(tx, companyId, cashSourceIds);
    const numbering = await this.lockNumbering(tx, companyId, drafts);
    const references = await this.catalog.readLineReferences(tx, companyId, {
      partnerIds: uniqueIds(lines.map(({ partnerId }) => partnerId)),
      employeeIds: uniqueIds(lines.map(({ employeeId }) => employeeId)),
      departmentIds: uniqueIds(lines.map(({ departmentId }) => departmentId)),
      expenseItemIds: uniqueIds(lines.map(({ expenseItemId }) => expenseItemId)),
      projectIds: uniqueIds(lines.map(({ projectId }) => projectId)),
      projectSubItemIds: uniqueIds(lines.map(({ projectItemId }) => projectItemId)),
      cashSourceIds,
    });
    const { firstPeriodStart } = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { firstPeriodStart: true },
    });
    const voucherTypes = new Map<string, IPostingVoucherType | null>();
    for (const typeId of uniqueIds(drafts.map(({ documentTypeId }) => documentTypeId))) {
      voucherTypes.set(typeId, await this.catalog.findVoucherType(tx, companyId, typeId));
    }
    const activeCurrencies = new Set<string>();
    for (const code of uniqueIds(drafts.map(({ currencyCode }) => currencyCode))) {
      if (await this.catalog.isCurrencyActive(tx, code)) activeCurrencies.add(code);
    }
    return {
      periods: new Map(periods.map((period) => [period.id, period])),
      firstPeriodStart: firstPeriodStart === null ? null : fromDateColumn(firstPeriodStart),
      accounts,
      references,
      voucherTypes,
      activeCurrencies,
      ...numbering,
    };
  }

  /** Each posting date and each document asked once, all the rules held by one statement. */
  private async lockNumbering(
    tx: TTx,
    companyId: string,
    drafts: readonly TSavedEntry[],
  ): Promise<Pick<IBatchFacts, 'entryNumbering' | 'documentNumbering'>> {
    const entryAsks = new Map<string, INumberingAsk>();
    const documentAsks = new Map<string, INumberingAsk>();
    drafts.forEach((draft) => {
      const postingDate = fromDateColumn(draft.postingDate);
      entryAsks.set(postingDate, { voucherTypeId: null, date: postingDate });
      const key = documentKeyOf(draft);
      if (key !== null && draft.documentDate !== null) {
        const date = fromDateColumn(draft.documentDate);
        documentAsks.set(key, { voucherTypeId: draft.documentTypeId, date });
      }
    });
    const lookups = await this.catalog.resolveNumberingRules(
      tx,
      companyId,
      [...entryAsks.values(), ...documentAsks.values()],
      { lock: true },
    );
    const answer = (keys: Iterable<string>, from: number): Map<string, INumberingLookup> =>
      new Map(
        [...keys].flatMap((key, index) => {
          const lookup = lookups[from + index];
          return lookup === undefined ? [] : [[key, lookup] as const];
        }),
      );
    return {
      entryNumbering: answer(entryAsks.keys(), 0),
      documentNumbering: answer(documentAsks.keys(), entryAsks.size),
    };
  }
}
