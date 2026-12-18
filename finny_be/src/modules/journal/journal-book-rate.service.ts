import {
  EPermissionAction,
  IBookRate,
  IBookRateQuery,
  ON_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService } from './journal-access.service';
import { composeBookRate } from './journal-book-rate.rules';
import { IPreviewRequest } from './journal-entry-preview.service';
import { journalEntryErrors } from './journal-entry.errors';

type TTx = Prisma.TransactionClient;

/** Catalogue 1.8: who fills a foreign-currency line, on a new entry, a draft or an amendment. */
const BOOK_RATE_CELLS = [
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.AmendPosted,
] as const;

const ZERO = new Prisma.Decimal(0);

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
   * The rate itself, read with `db`: a write that saves the suggested rate on its lines (M-09) reads
   * it in its own transaction. The entry being amended is left out, its own lines with it.
   */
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
