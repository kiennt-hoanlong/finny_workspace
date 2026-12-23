import {
  ECashFlowClassification,
  getReportLineTitle,
  ICashFlowLookup,
  ICashFlowLookupQuery,
  ICashFlowMapping,
  ICashFlowMappingChoices,
  ICashFlowMappingListQuery,
  ICodedRef,
} from '@finny/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ReportTemplate } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { visibleAt } from '../accounts/account.view';
import { SampleEntryReadsService } from '../sample-entries/sample-entry-reads.service';
import { toDirectionColumn } from './cash-flow-direction';
import { CashFlowMappingLookupService } from './cash-flow-mapping-lookup.service';
import { classifyCashFlowPart, isMappableLine } from './cash-flow-mapping.rules';
import {
  CASH_FLOW_MAPPING_SELECT,
  compareMappings,
  toCashFlowMappingView,
} from './cash-flow-mapping.view';

const toRef = ({ id, code, name }: ICodedRef): ICodedRef => ({ id, code, name });

/** 4.19 bước 2; a filter left out holds every row. */
const composeWhere = ({
  direction,
  indicator,
  search,
}: ICashFlowMappingListQuery): Prisma.CashFlowMappingWhereInput => ({
  ...(direction ? { direction: toDirectionColumn(direction) } : {}),
  ...(indicator === ECashFlowClassification.Excluded ? { isExcluded: true } : {}),
  ...(indicator && indicator !== ECashFlowClassification.Excluded
    ? { reportLine: { template: ReportTemplate.B03, code: indicator } }
    : {}),
  ...(search?.trim() ? { contraAccount: { code: { contains: search.trim() } } } : {}),
});

/**
 * "Danh mục › Nối lưu chuyển tiền" (FIN-02 UC 4.19), shared by the group: under a hundred rows, sorted
 * here and paged by the screen.
 */
@Injectable()
export class CashFlowMappingReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lookups: CashFlowMappingLookupService,
    private readonly sampleEntries: SampleEntryReadsService,
  ) {}

  /** Bước 1, 2. */
  async findAll(query: ICashFlowMappingListQuery): Promise<ICashFlowMapping[]> {
    const rows = await this.prisma.cashFlowMapping.findMany({
      where: composeWhere(query),
      select: CASH_FLOW_MAPPING_SELECT,
    });
    return rows.map(toCashFlowMappingView).sort(compareMappings);
  }

  async findOne(id: string): Promise<ICashFlowMapping> {
    const row = await this.prisma.cashFlowMapping.findUnique({
      where: { id },
      select: CASH_FLOW_MAPPING_SELECT,
    });
    if (!row) {
      throw new NotFoundException('Cash flow mapping not found');
    }
    return toCashFlowMappingView(row);
  }

  /** What the selects offer (quy tắc hiển thị): entries in use that move money, QT-90 b. */
  async findChoices(): Promise<ICashFlowMappingChoices> {
    const [lines, entries] = await Promise.all([
      this.prisma.reportLine.findMany({
        where: { template: ReportTemplate.B03 },
        select: { id: true, code: true, name: true, isTotal: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.sampleEntries.findMoves(this.prisma),
    ]);
    return {
      indicators: lines
        .filter(isMappableLine)
        .map((line) => toRef({ ...line, name: getReportLineTitle(line.name) })),
      sampleEntries: entries
        .filter(({ isActive, moves }) => isActive && moves.length > 0)
        .map(toRef),
    };
  }

  /**
   * "Thử tra" (bước 3): the rule FIN-13 classifies a cash line by, on the chart of the working
   * company. It reads only.
   */
  async lookUp(
    companyId: string,
    { direction, accountId, sampleEntryId }: ICashFlowLookupQuery,
  ): Promise<ICashFlowLookup> {
    const isAccountKnown =
      (await this.prisma.account.count({ where: { id: accountId, ...visibleAt(companyId) } })) > 0;
    const isEntryKnown =
      sampleEntryId === undefined ||
      (await this.sampleEntries.findMoves(this.prisma, [sampleEntryId])).length > 0;
    if (!isAccountKnown || !isEntryKnown) {
      throw new BadRequestException('Unknown account or sample entry');
    }
    const table = await this.lookups.readTable(this.prisma, companyId, [accountId]);
    const { classification, mappingRowId } = classifyCashFlowPart(
      { direction, contraAccountId: accountId },
      table,
      sampleEntryId ?? null,
    );
    const mapping = mappingRowId === null ? null : await this.findOne(mappingRowId);
    return { classification, indicator: mapping?.indicator ?? null, mapping };
  }
}
