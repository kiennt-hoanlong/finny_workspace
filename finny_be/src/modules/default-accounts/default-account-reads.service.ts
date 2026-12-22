import {
  ECatalogStatus,
  EEntryLineRole,
  IDefaultAccount,
  IDefaultAccountListQuery,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { compareDefaultAccounts, matchesDefaultAccountQuery } from './default-account.rules';
import {
  DEFAULT_ACCOUNT_SELECT,
  toDefaultAccountView,
  TDefaultAccountRow,
} from './default-account.view';

type TClient = Prisma.TransactionClient;

/** QT-01: the shared rows and the working company's own. */
export const visibleAt = (companyId: string): Prisma.DefaultAccountWhereInput => ({
  OR: [{ companyId: null }, { companyId }],
});

/** A row the working company sees, or 404: another company's row does not exist for it (R40). */
export const findDefaultAccountRow = async (
  client: TClient,
  id: string,
  companyId: string,
): Promise<TDefaultAccountRow> => {
  const row = await client.defaultAccount.findFirst({
    where: { id, ...visibleAt(companyId) },
    select: DEFAULT_ACCOUNT_SELECT,
  });
  if (!row) {
    throw new NotFoundException('Default account not found');
  }
  return row;
};

/** "Danh mục › Tài khoản ngầm định" (FIN-02 UC 4.12): a few dozen rows, sorted here. */
@Injectable()
export class DefaultAccountReadsService {
  constructor(private readonly prisma: PrismaService) {}

  /** UC 4.2 nhánh 1c: every row on the account, of any company. */
  async findUsingAccount(
    client: TClient,
    accountId: string,
  ): Promise<
    {
      companyId: string | null;
      lineRole: EEntryLineRole;
      status: ECatalogStatus;
      voucherTypeName: string | null;
    }[]
  > {
    const rows = await client.defaultAccount.findMany({
      where: { accountId },
      select: {
        companyId: true,
        lineRole: true,
        status: true,
        voucherType: { select: { name: true } },
      },
    });
    return rows.map(({ voucherType, ...row }) => ({
      ...row,
      voucherTypeName: voucherType?.name ?? null,
    }));
  }

  /** Bước 1. */
  async findAll(companyId: string, query: IDefaultAccountListQuery): Promise<IDefaultAccount[]> {
    const rows = await this.prisma.defaultAccount.findMany({
      where: visibleAt(companyId),
      select: DEFAULT_ACCOUNT_SELECT,
    });
    return rows
      .filter((row) => matchesDefaultAccountQuery(row, query))
      .map((row) => ({ row, voucherTypeCode: row.voucherType?.code ?? null }))
      .sort((left, right) =>
        compareDefaultAccounts(
          { ...left.row, voucherTypeCode: left.voucherTypeCode },
          { ...right.row, voucherTypeCode: right.voucherTypeCode },
        ),
      )
      .map(({ row }) => toDefaultAccountView(row));
  }

  async findOne(id: string, companyId: string): Promise<IDefaultAccount> {
    return toDefaultAccountView(await findDefaultAccountRow(this.prisma, id, companyId));
  }
}
