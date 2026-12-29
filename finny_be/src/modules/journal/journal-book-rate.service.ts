import {
  EPermissionAction,
  IBookRate,
  IBookRateQuery,
  IJournalEntryLineInput,
  ON_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService } from './journal-access.service';
import {
  composeBookRate,
  findUntouchedLine,
  isPaidAtBookRate,
  ISavedBookRates,
  pickBookRate,
} from './journal-book-rate.rules';
import type { IPreviewRequest } from './journal-entry-preview.service';
import { journalEntryErrors } from './journal-entry.errors';
import type { IPostingAccount } from './ledger-catalog.service';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** Catalogue 1.8: who fills a foreign-currency line, on a new entry, a draft or an amendment. */
const BOOK_RATE_CELLS = [
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.AmendPosted,
] as const;

const ZERO = new Prisma.Decimal(0);

type TBookRateLine = Pick<
  IJournalEntryLineInput,
  'id' | 'accountId' | 'credit' | 'foreignAmount' | 'rateType' | 'fundSourceId'
>;

/** What a rate is suggested by, besides the lines. */
interface IBookRateFacts {
  accounts: ReadonlyMap<string, IPostingAccount>;
  saved?: ISavedBookRates;
}

/**
 * Route 1.8 (UC 4.2 step 5): the book rate of a fund source of the working company on a posting
 * date, from the lines of the entries in the books up to that day, both sides of it: no table of
 * rates is needed (ruling of 18/12).
 */
@Injectable()
export class JournalBookRateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
  ) {}

  async readBookRate(
    { user, audit, path }: IPreviewRequest,
    query: IBookRateQuery,
  ): Promise<IBookRate> {
    const companyId = workingCompanyOf(user);
    await this.access.assertAnyCell(
      await this.access.read(user.id, companyId),
      BOOK_RATE_CELLS,
      audit,
      path,
    );
    const fundSource = await this.prisma.cashSource.findFirst({
      where: { id: query.fundSourceId, companyId },
      select: { id: true },
    });
    if (fundSource === null) {
      throw journalEntryErrors.rejected('fundSourceId: no such fund source at the working company');
    }
    return this.compute(this.prisma, companyId, query);
  }

  /**
   * M-09: for each line of an entry, the book rate its dong are filled in at, or `null`. Read with
   * `db`: a save reads it in its own transaction. `saved`: the entry as it is, when saved again.
   */
  async suggest(
    db: TTx,
    companyId: string,
    entry: Pick<IBookRateQuery, 'postingDate' | 'excludeEntryId'>,
    lines: readonly TBookRateLine[],
    { accounts, saved }: IBookRateFacts,
  ): Promise<(string | null)[]> {
    const untouched = lines.map((line) => findUntouchedLine(line, entry.postingDate, saved));
    const sources = lines.map((line, index) =>
      untouched[index] === undefined && isPaidAtBookRate(line, accounts.get(line.accountId))
        ? line.fundSourceId
        : null,
    );
    const rates = new Map<string, IBookRate>();
    for (const fundSourceId of uniqueIds(sources)) {
      rates.set(fundSourceId, await this.compute(db, companyId, { ...entry, fundSourceId }));
    }
    return lines.map((line, index) => {
      const before = untouched[index];
      return before === undefined
        ? pickBookRate(line, rates.get(sources[index] ?? ''))
        : before.suggestedBookRate;
    });
  }

  /** The rate itself. The entry being amended is left out, its own lines with it. */
  async compute(db: TTx, companyId: string, query: IBookRateQuery): Promise<IBookRate> {
    const where: Prisma.JournalEntryLineWhereInput = {
      companyId,
      fundSourceId: query.fundSourceId,
      postingDate: { lte: toDateColumn(query.postingDate) },
      journalEntry: {
        status: { in: [...ON_BOOK_ENTRY_STATUSES] },
        ...(query.excludeEntryId === undefined ? {} : { id: { not: query.excludeEntryId } }),
      },
    };
    const [inflow, outflow] = await Promise.all([
      db.journalEntryLine.aggregate({
        where: { ...where, debit: { gt: 0 } },
        _sum: { debit: true, foreignAmount: true },
      }),
      db.journalEntryLine.aggregate({
        where: { ...where, credit: { gt: 0 } },
        _sum: { credit: true, foreignAmount: true },
      }),
    ]);
    return composeBookRate({
      debit: inflow._sum.debit ?? ZERO,
      credit: outflow._sum.credit ?? ZERO,
      foreignDebit: inflow._sum.foreignAmount ?? ZERO,
      foreignCredit: outflow._sum.foreignAmount ?? ZERO,
    });
  }
}
