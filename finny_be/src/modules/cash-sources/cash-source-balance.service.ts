import { BASE_CURRENCY_CODE } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { readBehindRowLock, TReadBooks } from '../../database/row-lock';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { findSourceLeft, ISourceLeft } from './cash-source.rules';
import { TCashSourceRow } from './cash-source.view';

/** What the books leave in a cash source: it is stopped only once settled (QT-59 g). */
@Injectable()
export class CashSourceBalanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usage: CatalogueUsageService,
  ) {}

  /** Ngừng dùng 3a. The caller holds the source, or only tells the user before they ask. */
  async findLeft(readBooks: TReadBooks, row: TCashSourceRow): Promise<ISourceLeft | null> {
    return findSourceLeft(row.currencyCode, await readBooks((books) => this.read(books, row.id)));
  }

  /** Xác nhận 2c, in the transaction of the decision, which holds the source from now on. */
  async isSettledForDecision(tx: Prisma.TransactionClient, row: TCashSourceRow): Promise<boolean> {
    const balance = await readBehindRowLock(this.prisma, tx, 'cash_sources', row.id, (books) =>
      this.read(books, row.id),
    );
    return findSourceLeft(row.currencyCode, balance) === null;
  }

  /** The currency as a sentence writes it: its code and how many decimals. */
  async findDecimals(tx: Prisma.TransactionClient, currencyCode: string): Promise<number> {
    if (currencyCode === BASE_CURRENCY_CODE) {
      return 0;
    }
    const { decimals } = await tx.currency.findUniqueOrThrow({
      where: { code: currencyCode },
      select: { decimals: true },
    });
    return decimals;
  }

  private async read(books: Prisma.TransactionClient, id: string) {
    const balances = await this.usage.readFundSourceBalances(books, [id]);
    return balances.get(id) ?? { balance: 0, foreignBalance: 0 };
  }
}
