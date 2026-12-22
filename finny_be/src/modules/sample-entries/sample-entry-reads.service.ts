import {
  ECatalogStatus,
  ISampleEntry,
  ISampleEntryListQuery,
  ISampleEntryNextCode,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { composeNextSampleEntryCode, matchesSampleEntryQuery } from './sample-entry.rules';
import {
  SAMPLE_ENTRY_SELECT,
  toMatchFacts,
  toSampleEntryView,
  TSampleEntryRow,
} from './sample-entry.view';

type TClient = Prisma.TransactionClient;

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
  constructor(private readonly prisma: PrismaService) {}

  /** UC 4.2 nhánh 1c: the entries with a line on the account, by code. */
  async findUsingAccount(
    client: TClient,
    accountId: string,
  ): Promise<{ code: string; status: ECatalogStatus }[]> {
    return client.sampleEntry.findMany({
      where: {
        lines: { some: { OR: [{ debitAccountId: accountId }, { creditAccountId: accountId }] } },
      },
      select: { code: true, status: true },
      orderBy: { code: 'asc' },
    });
  }

  /** Bước 1: sorted by code. */
  async findAll(query: ISampleEntryListQuery): Promise<ISampleEntry[]> {
    const rows = await this.prisma.sampleEntry.findMany({
      orderBy: { code: 'asc' },
      select: SAMPLE_ENTRY_SELECT,
    });
    return rows
      .filter((row) => matchesSampleEntryQuery(toMatchFacts(row), query))
      .map(toSampleEntryView);
  }

  async findOne(id: string): Promise<ISampleEntry> {
    return toSampleEntryView(await findSampleEntryRow(this.prisma, id));
  }

  /** Bước 2: the code "Thêm nghiệp vụ mẫu" fills in. */
  async findNextCode(): Promise<ISampleEntryNextCode> {
    const rows = await this.prisma.sampleEntry.findMany({ select: { code: true } });
    return { code: composeNextSampleEntryCode(rows.map((row) => row.code)) };
  }
}
