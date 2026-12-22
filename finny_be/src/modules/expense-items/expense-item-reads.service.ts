import { EExpenseItemStatus, IExpenseItem } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { EXPENSE_ITEM_SELECT, toExpenseItemView } from './expense-item.view';

/**
 * "Hạng mục chi phí" (UC 4.8 bước 1): every group and item of the group, by code. The catalogue is
 * small, so the page filters and searches the whole list and exports what it shows.
 */
@Injectable()
export class ExpenseItemReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<IExpenseItem[]> {
    const rows = await this.prisma.expenseItem.findMany({
      select: EXPENSE_ITEM_SELECT,
      orderBy: { code: 'asc' },
    });
    return rows.map(toExpenseItemView);
  }

  async findOne(id: string): Promise<IExpenseItem> {
    const row = await this.prisma.expenseItem.findUnique({
      where: { id },
      select: EXPENSE_ITEM_SELECT,
    });
    if (!row) {
      throw new NotFoundException('Expense item not found');
    }
    return toExpenseItemView(row);
  }

  /** For a catalogue that points to the item (QT-02 b); `null` when it is unknown. */
  async findLinkFact(
    client: Prisma.TransactionClient,
    id: string,
  ): Promise<{ code: string; isActive: boolean } | null> {
    const row = await client.expenseItem.findUnique({
      where: { id },
      select: { code: true, status: true },
    });
    return row && { code: row.code, isActive: row.status === EExpenseItemStatus.Active };
  }
}
