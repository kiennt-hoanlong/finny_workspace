import {
  ECatalogStatus,
  IVoucherType,
  IVoucherTypeDetail,
  IVoucherTypeListQuery,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { matchesVoucherTypeQuery } from './voucher-type.rules';
import {
  ATTACHMENT_RULE_SELECT,
  toVoucherTypeDetail,
  toVoucherTypeView,
  TVoucherTypeRow,
  VOUCHER_TYPE_SELECT,
} from './voucher-type.view';

type TClient = Prisma.TransactionClient;

/**
 * "Danh mục › Loại chứng từ" (FIN-02 UC 4.10), shared by the whole group. The catalogue holds a few
 * dozen types, so the search that ignores marks runs on the rows read.
 */
@Injectable()
export class VoucherTypeReadsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Bước 1: sorted by code. */
  async findAll(query: IVoucherTypeListQuery): Promise<IVoucherType[]> {
    const rows = await this.prisma.voucherType.findMany({
      orderBy: { code: 'asc' },
      select: VOUCHER_TYPE_SELECT,
    });
    return rows.filter((row) => matchesVoucherTypeQuery(row, query)).map(toVoucherTypeView);
  }

  async findOne(id: string, client: TClient = this.prisma): Promise<IVoucherTypeDetail> {
    const row = await this.findRow(client, id);
    const rules = await client.voucherAttachmentRule.findMany({
      where: { voucherTypeId: id },
      select: ATTACHMENT_RULE_SELECT,
    });
    return toVoucherTypeDetail(row, rules);
  }

  async findSummary(id: string): Promise<IVoucherType> {
    return toVoucherTypeView(await this.findRow(this.prisma, id));
  }

  /** For a catalogue that points to the type (QT-02 b); `null` when it is unknown. */
  async findLinkFact(
    client: TClient,
    id: string,
  ): Promise<{ code: string; isActive: boolean } | null> {
    const row = await client.voucherType.findUnique({
      where: { id },
      select: { code: true, status: true },
    });
    return row && { code: row.code, isActive: row.status === ECatalogStatus.Active };
  }

  async findRow(client: TClient, id: string): Promise<TVoucherTypeRow> {
    const row = await client.voucherType.findUnique({ where: { id }, select: VOUCHER_TYPE_SELECT });
    if (!row) {
      throw new NotFoundException('Voucher type not found');
    }
    return row;
  }
}
