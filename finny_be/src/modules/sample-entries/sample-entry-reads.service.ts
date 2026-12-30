import {
  ECatalogStatus,
  ICashFlowTarget,
  ICodedRef,
  ISampleEntry,
  ISampleEntryCashFlowPreviewInput,
  ISampleEntryListQuery,
  ISampleEntryNextCode,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AccountLinksService } from '../accounts/account-links.service';
import { CashFlowMappingLookupService } from '../cash-flow-mappings/cash-flow-mapping-lookup.service';
import { composeSampleMoves, ICashFlowMove } from '../cash-flow-mappings/cash-flow-mapping.rules';
import { composeNextSampleEntryCode, matchesSampleEntryQuery } from './sample-entry.rules';
import {
  SAMPLE_ENTRY_SELECT,
  toMatchFacts,
  toSampleEntryView,
  TSampleEntryRow,
} from './sample-entry.view';

type TClient = Prisma.TransactionClient;

/** A sample transaction with the money it moves, for the mapping of UC 4.19. */
export interface ISampleEntryMoves extends ICodedRef {
  isActive: boolean;
  moves: ICashFlowMove[];
}

/** An entry with its lines and uses, or 404. */
export const findSampleEntryRow = async (client: TClient, id: string): Promise<TSampleEntryRow> => {
  const row = await client.sampleEntry.findUnique({ where: { id }, select: SAMPLE_ENTRY_SELECT });
  if (!row) {
    throw new NotFoundException('Sample entry not found');
  }
  return row;
};

/**
 * "Danh mục › Nghiệp vụ mẫu" (FIN-02 UC 4.11), shared by the group. The catalogue holds a few
 * dozen entries, so the search that ignores marks runs on the rows read; the screen pages them.
 */
@Injectable()
export class SampleEntryReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: AccountLinksService,
    private readonly cashFlowMappings: CashFlowMappingLookupService,
  ) {}

  /** UC 4.2 nhánh 1c: the entries with a line on the account, by code. */
  async findUsingAccount(
    client: TClient,
    accountId: string,
  ): Promise<{ code: string; name: string; status: ECatalogStatus }[]> {
    return client.sampleEntry.findMany({
      where: {
        lines: { some: { OR: [{ debitAccountId: accountId }, { creditAccountId: accountId }] } },
      },
      select: { code: true, name: true, status: true },
      orderBy: { code: 'asc' },
    });
  }

  /** Bước 1: sorted by code. */
  async findAll(query: ISampleEntryListQuery): Promise<ISampleEntry[]> {
    const rows = await this.prisma.sampleEntry.findMany({
      orderBy: { code: 'asc' },
      select: SAMPLE_ENTRY_SELECT,
    });
    return this.toViews(rows.filter((row) => matchesSampleEntryQuery(toMatchFacts(row), query)));
  }

  async findOne(id: string): Promise<ISampleEntry> {
    const row = await findSampleEntryRow(this.prisma, id);
    const [view] = await this.toViews([row]);
    if (!view) {
      throw new NotFoundException('Sample entry not found');
    }
    return view;
  }

  /** UC 4.19: the entries that move money, by code; those of `ids`, or every one. */
  async findMoves(client: TClient, ids?: readonly string[]): Promise<ISampleEntryMoves[]> {
    const rows = await client.sampleEntry.findMany({
      where: ids ? { id: { in: [...ids] } } : {},
      select: SAMPLE_ENTRY_SELECT,
      orderBy: { code: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      isActive: row.status === ECatalogStatus.Active,
      moves: composeSampleMoves(row.lines),
    }));
  }

  /** Bảng 4.11a dòng 7 on the form: the lines being typed, one without both accounts left out. */
  async previewCashFlow({
    sampleEntryId,
    lines,
  }: ISampleEntryCashFlowPreviewInput): Promise<ICashFlowTarget[]> {
    const ids = lines.flatMap(({ debitAccountId, creditAccountId }) =>
      debitAccountId && creditAccountId ? [debitAccountId, creditAccountId] : [],
    );
    const accounts = new Map(
      (await this.accounts.findLinkFacts(this.prisma, [...new Set(ids)])).map((account) => [
        account.id,
        account,
      ]),
    );
    const typed = lines.flatMap(({ debitAccountId, creditAccountId }) => {
      const debitAccount = accounts.get(debitAccountId ?? '');
      const creditAccount = accounts.get(creditAccountId ?? '');
      return debitAccount && creditAccount ? [{ debitAccount, creditAccount }] : [];
    });
    const [targets = []] = await this.cashFlowMappings.readSampleTargets(this.prisma, [
      { id: sampleEntryId, moves: composeSampleMoves(typed) },
    ]);
    return targets;
  }

  /** Bước 2: the code "Thêm nghiệp vụ mẫu" fills in. */
  async findNextCode(): Promise<ISampleEntryNextCode> {
    const rows = await this.prisma.sampleEntry.findMany({ select: { code: true } });
    return { code: composeNextSampleEntryCode(rows.map((row) => row.code)) };
  }

  private async toViews(rows: readonly TSampleEntryRow[]): Promise<ISampleEntry[]> {
    const targets = await this.cashFlowMappings.readSampleTargets(
      this.prisma,
      rows.map(({ id, lines }) => ({ id, moves: composeSampleMoves(lines) })),
    );
    return rows.map((row, index) => ({
      ...toSampleEntryView(row),
      cashFlowTargets: targets[index] ?? [],
    }));
  }
}
