import { ECashFlowDirection, EReportTemplate, ICashFlowMappingInput } from '@finny/shared';
import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AccountChainsService } from '../accounts/account-chains.service';
import { ReportLineLookupService } from '../report-lines/report-line-lookup.service';
import { SampleEntryReadsService } from '../sample-entries/sample-entry-reads.service';
import { toDirectionColumn } from './cash-flow-direction';
import { CashFlowMappingLookupService } from './cash-flow-mapping-lookup.service';
import { hasSampleMove, IMappingFacts, nameMapping } from './cash-flow-mapping.rules';
import { TCashFlowMappingRow } from './cash-flow-mapping.view';

type TClient = Prisma.TransactionClient;

/**
 * What 4.19 bước 5 checks of a row to save, read through the caller's transaction. An id that names
 * nothing is a malformed request, not one of the refusals of the spec.
 */
@Injectable()
export class CashFlowMappingFactsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: AccountChainsService,
    private readonly reportLines: ReportLineLookupService,
    private readonly sampleEntries: SampleEntryReadsService,
    private readonly lookups: CashFlowMappingLookupService,
  ) {}

  /** The row as sent, and what it points to. `current` is the row being edited. */
  async read(
    tx: TClient,
    input: ICashFlowMappingInput,
    current: TCashFlowMappingRow | null,
  ): Promise<IMappingFacts> {
    const { direction, contraAccountId, isExcluded } = input;
    const indicator = isExcluded ? null : await this.findIndicator(tx, input.indicatorId);
    return {
      direction,
      account: await this.findAccount(tx, contraAccountId, current),
      entry: await this.findEntry(tx, input, current),
      indicator,
      isExcluded,
      isTaken: await this.isTaken(tx, input, current),
    };
  }

  /** 5a (QT-90 c), first in the diagram; the unique index still decides between two saves at once. */
  private async isTaken(
    tx: TClient,
    { direction, contraAccountId, sampleEntryId }: ICashFlowMappingInput,
    current: TCashFlowMappingRow | null,
  ): Promise<boolean> {
    if (direction === null || contraAccountId === null) return false;
    const count = await tx.cashFlowMapping.count({
      where: {
        direction: toDirectionColumn(direction),
        contraAccountId,
        sampleEntryId,
        ...(current ? { id: { not: current.id } } : {}),
      },
    });
    return count > 0;
  }

  private async findAccount(
    tx: TClient,
    id: string | null,
    current: TCashFlowMappingRow | null,
  ): Promise<IMappingFacts['account']> {
    if (id === null) return null;
    const account = (await this.accounts.findChainFacts(tx, [id])).get(id);
    if (!account) {
      throw new BadRequestException('Unknown account');
    }
    return { ...account, isKept: id === current?.contraAccountId };
  }

  private async findIndicator(tx: TClient, id: string | null): Promise<IMappingFacts['indicator']> {
    if (id === null) return null;
    const [line] = await this.reportLines.findLines(tx, EReportTemplate.B03, [id]);
    if (!line) {
      throw new BadRequestException('Unknown line of B03');
    }
    return line;
  }

  /** 5d reads the lines of the entry; without a direction or an account there is nothing to match. */
  private async findEntry(
    tx: TClient,
    { direction, contraAccountId, sampleEntryId }: ICashFlowMappingInput,
    current: TCashFlowMappingRow | null,
  ): Promise<IMappingFacts['entry']> {
    if (sampleEntryId === null) return null;
    const [entry] = await this.sampleEntries.findMoves(tx, [sampleEntryId]);
    if (!entry) {
      throw new BadRequestException('Unknown sample entry');
    }
    const contraIds = entry.moves.map((move) => move.contraAccountId);
    const { chains } = await this.lookups.readTable(tx, null, contraIds);
    return {
      code: entry.code,
      isActive: entry.isActive,
      isKept: sampleEntryId === current?.sampleEntryId,
      isMatching:
        direction === null ||
        contraAccountId === null ||
        hasSampleMove({ direction, contraAccountId }, entry.moves, chains),
    };
  }

  /** The row a save that lost to another at the same moment asked for, named after the rollback. */
  async nameInput(input: ICashFlowMappingInput): Promise<string[]> {
    const accountId = input.contraAccountId ?? '';
    const account = (await this.accounts.findChainFacts(this.prisma, [accountId])).get(accountId);
    const [entry] = input.sampleEntryId
      ? await this.sampleEntries.findMoves(this.prisma, [input.sampleEntryId])
      : [];
    return nameMapping(
      input.direction ?? ECashFlowDirection.In,
      account?.code ?? '',
      entry?.code ?? null,
    );
  }
}
