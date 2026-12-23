import { EReportLineMethod, EReportTemplate, IReportLine, IReportLineAccount } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  REPORT_LINE_ACCOUNT_SELECT,
  REPORT_LINE_SELECT,
  toReportLineAccountView,
  toReportLineView,
} from './report-line.view';

const METHOD_ORDER = new Map(
  Object.values(EReportLineMethod).map((method, index) => [method, index]),
);

/** By account, the rows that add before those that take away, then in the order of Bảng 4.5. */
const compareAccounts = (left: IReportLineAccount, right: IReportLineAccount): number =>
  (left.account?.code ?? '').localeCompare(right.account?.code ?? '') ||
  right.sign.localeCompare(left.sign) ||
  (METHOD_ORDER.get(left.method) ?? 0) - (METHOD_ORDER.get(right.method) ?? 0) ||
  left.term.localeCompare(right.term);

/** "Danh mục › Chỉ tiêu báo cáo" (FIN-02 UC 4.5 bước 1 đến 3), shared by the group. */
@Injectable()
export class ReportLineReadsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Bước 2: every line of a statement in its order; the screen searches and filters the tree. */
  async findAll(template: EReportTemplate): Promise<IReportLine[]> {
    const rows = await this.prisma.reportLine.findMany({
      where: { template },
      orderBy: { sortOrder: 'asc' },
      select: REPORT_LINE_SELECT,
    });
    return rows.map(toReportLineView);
  }

  /** Bước 3: the rows of one line. */
  async findAccounts(reportLineId: string): Promise<IReportLineAccount[]> {
    const line = await this.prisma.reportLine.findUnique({
      where: { id: reportLineId },
      select: { accounts: { select: REPORT_LINE_ACCOUNT_SELECT } },
    });
    if (!line) {
      throw new NotFoundException('Report line not found');
    }
    return line.accounts.map(toReportLineAccountView).sort(compareAccounts);
  }
}
