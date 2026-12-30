import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalEntryStatus,
  ICloseMisaPeriodInput,
  IMisaClosingEntry,
  IMisaClosingResult,
  IMisaOpenEntry,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { readInBatches } from '../../database/in-batches';
import { PrismaService } from '../../database/prisma.service';
import { IJournalRequest, JournalAccessService } from './journal-access.service';
import { journalEntryErrors } from './journal-entry.errors';
import { readLedgerSnapshot } from './ledger-snapshot';
import { LEDGER_BATCH_TIMEOUT_MS, LedgerWriteService } from './ledger-write.service';
import { IMisaClosable, isClosingRepeated } from './misa-closing.rules';
import {
  MISA_CLOSING_SELECT,
  readMisaClosing,
  readMisaEntryDay,
  TMisaClosingRow,
  toMisaOpenEntry,
} from './misa-closing.view';
import { MisaVersionChangesService } from './misa-version-changes.service';
import { misaVersionErrors } from './misa-version.errors';
import { findMisaPeriodIds, ORIGINAL_CHANGES } from './misa-version.sql';
import { inOrderOf } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** Who writes, where and when. */
interface IWriteMark {
  companyId: string;
  actorId: string;
  at: Date;
}

/** An entry of the list, held for the closing. */
interface IHeldEntry extends IMisaClosable {
  postingDate: string;
}

interface IPeriodDays {
  startDate: Date;
  endDate: Date;
}

const numbersOf = (entries: readonly IHeldEntry[]): string[] =>
  entries.map(({ entryNumber }) => entryNumber);

const idsOf = (entries: readonly IHeldEntry[]): string[] => entries.map(({ row }) => row.id);

/**
 * "Chốt version MISA" of a period, open or locked (UC 4.19). Nothing of the original books moves:
 * an entry is closed as it stands in the MISA version, until either of its two contents changes.
 */
@Injectable()
export class MisaClosingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly ledger: LedgerWriteService,
    private readonly changes: MisaVersionChangesService,
  ) {}

  /** Bước 2: the entries "Chưa chốt" of the period. */
  async listOpen(request: IJournalRequest, periodId: string): Promise<IMisaOpenEntry[]> {
    const companyId = await this.access.assertMayExportMisa(request);
    return readLedgerSnapshot(this.prisma, async (tx) => {
      const period = await this.readPeriod(tx, companyId, periodId);
      const ids = await findMisaPeriodIds(tx, { companyId, ...period, isClosed: false });
      return (await this.readEntries(tx, companyId, ids)).map(toMisaOpenEntry);
    });
  }

  /**
   * Bước 4: all of the list, or none of it when an entry of the period changed since it was read
   * (4a). Sent again by the same person, it answers as the first time and writes nothing.
   */
  async close(
    request: IJournalRequest,
    { periodId, entries }: ICloseMisaPeriodInput,
  ): Promise<IMisaClosingResult> {
    const companyId = await this.access.assertMayExportMisa(request);
    if (entries.every(({ isLeftOpen }) => isLeftOpen)) {
      throw misaVersionErrors.nothingToClose();
    }
    const { user, audit } = request;
    // Not the books: no amount of theirs moves, and no number is given.
    const options = { audit, holdBooks: false, timeoutMs: LEDGER_BATCH_TIMEOUT_MS };
    return this.ledger.run(companyId, options, async (tx) => {
      const held = await this.holdEntries(tx, companyId, entries);
      const isRepeated = isClosingRepeated(held, user.id);
      if (!isRepeated) {
        await this.changes.assertClosable(tx, held, user.id);
      }
      const period = await this.readPeriod(tx, companyId, periodId);
      this.assertInPeriod(period, held);
      const closed = held.filter(({ isLeftOpen }) => !isLeftOpen);
      const leftOpen = held.filter(({ isLeftOpen }) => isLeftOpen);
      const result = { periodId, closedCount: closed.length, leftOpenCount: leftOpen.length };
      if (isRepeated) {
        return { result, auditEntries: [] };
      }
      const unlisted = await this.readUnlisted(tx, companyId, period, held);
      await this.changes.assertUnlistedSame(tx, unlisted, user.id);
      const mark: IWriteMark = { companyId, actorId: user.id, at: new Date() };
      await this.writeClosed(tx, idsOf(closed), mark);
      await this.writeLeftOpen(tx, idsOf(leftOpen), mark);
      return {
        result,
        auditEntries: [
          {
            action: EAuditAction.Update,
            objectType: EAuditObjectType.MisaVersion,
            module: EAuditModule.Fin13,
            objectId: periodId,
            companyId,
            after: { closedEntries: numbersOf(closed), leftOpenEntries: numbersOf(leftOpen) },
          },
        ],
      };
    });
  }

  private async readPeriod(tx: TTx, companyId: string, periodId: string): Promise<IPeriodDays> {
    const period = await tx.accountingPeriod.findFirst({
      where: { id: periodId, companyId },
      select: { startDate: true, endDate: true },
    });
    if (period === null) {
      throw journalEntryErrors.rejected('periodId: no such period at the working company');
    }
    return period;
  }

  /** The entries asked for, by number. A write to one of them, in either version, now waits. */
  private async holdEntries(
    tx: TTx,
    companyId: string,
    entries: readonly IMisaClosingEntry[],
  ): Promise<IHeldEntry[]> {
    const asked = new Map(entries.map((entry) => [entry.id, entry]));
    await this.ledger.lockEntries(tx, companyId, [...asked.keys()]);
    const rows = await this.readByNumber(tx, companyId, [...asked.keys()]);
    const held = rows.flatMap((row) => {
      const entry = asked.get(row.id);
      if (entry === undefined) {
        return [];
      }
      const closing = readMisaClosing(row);
      return [
        { row, ...readMisaEntryDay(row), read: entry, isLeftOpen: entry.isLeftOpen, closing },
      ];
    });
    if (held.length !== entries.length) {
      throw journalEntryErrors.rejected('entries: one is unknown, a draft, or there twice');
    }
    return held;
  }

  /** The open entries of the period that were not on the list, by number. */
  private async readUnlisted(
    tx: TTx,
    companyId: string,
    period: IPeriodDays,
    listed: readonly IHeldEntry[],
  ): Promise<Pick<IHeldEntry, 'row' | 'entryNumber'>[]> {
    const onList = new Set(idsOf(listed));
    const ids = await findMisaPeriodIds(tx, { companyId, ...period, isClosed: false });
    const unlisted = ids.filter((id) => !onList.has(id));
    const rows = await this.readByNumber(tx, companyId, unlisted);
    return rows.map((row) => ({ row, entryNumber: readMisaEntryDay(row).entryNumber }));
  }

  private async readByNumber(
    tx: TTx,
    companyId: string,
    ids: readonly string[],
  ): Promise<TMisaClosingRow[]> {
    const numbered = await tx.journalEntry.findMany({
      where: { companyId, id: { in: [...ids] }, status: { not: EJournalEntryStatus.Draft } },
      orderBy: { entryNumber: 'asc' },
      select: { id: true },
    });
    return this.readEntries(
      tx,
      companyId,
      numbered.map(({ id }) => id),
    );
  }

  /** In the order given. A period may have `MISA_CLOSING_ENTRIES_MAX` of them. */
  private async readEntries(
    tx: TTx,
    companyId: string,
    ids: readonly string[],
  ): Promise<TMisaClosingRow[]> {
    const rows = await readInBatches(ids, (batch) =>
      tx.journalEntry.findMany({
        where: { companyId, id: { in: batch } },
        select: MISA_CLOSING_SELECT,
      }),
    );
    return inOrderOf(ids, rows);
  }

  /** The list is that of one period: an entry elsewhere was never on it. */
  private assertInPeriod(period: IPeriodDays, entries: readonly IHeldEntry[]): void {
    const [start, end] = [fromDateColumn(period.startDate), fromDateColumn(period.endDate)];
    if (entries.some(({ postingDate }) => postingDate < start || postingDate > end)) {
      throw journalEntryErrors.rejected('entries: one is of another period');
    }
  }

  /** Closed as they are now, with "Để lại, chưa chốt" gone. Their content does not move. */
  private async writeClosed(
    tx: TTx,
    ids: readonly string[],
    { companyId, actorId, at }: IWriteMark,
  ): Promise<void> {
    await tx.$executeRaw`
      INSERT INTO "misa_version_entries" ("journalEntryId", "companyId", "originalChanges",
        "isClosed", "closedById", "closedAt", "updatedAt")
      SELECT o."id", o."companyId", ${ORIGINAL_CHANGES},
        true, ${actorId}::text, ${at}::timestamp, ${at}::timestamp
      FROM "journal_entries" o
      WHERE o."companyId" = ${companyId} AND o."id" = ANY(${ids}::text[])
      ON CONFLICT ("journalEntryId") DO UPDATE SET
        "originalChanges" = EXCLUDED."originalChanges",
        "isClosed" = true, "closedById" = EXCLUDED."closedById", "closedAt" = EXCLUDED."closedAt",
        "isLeftOpen" = false, "updatedAt" = EXCLUDED."updatedAt"`;
  }

  /** One closed before its original changed still has the marks of that closing: they go. */
  private async writeLeftOpen(
    tx: TTx,
    ids: readonly string[],
    { companyId, at }: IWriteMark,
  ): Promise<void> {
    await tx.$executeRaw`
      INSERT INTO "misa_version_entries" ("journalEntryId", "companyId", "originalChanges",
        "isLeftOpen", "updatedAt")
      SELECT o."id", o."companyId", ${ORIGINAL_CHANGES}, true, ${at}::timestamp
      FROM "journal_entries" o
      WHERE o."companyId" = ${companyId} AND o."id" = ANY(${ids}::text[])
      ON CONFLICT ("journalEntryId") DO UPDATE SET
        "isClosed" = false, "closedById" = NULL, "closedAt" = NULL,
        "isLeftOpen" = true, "updatedAt" = EXCLUDED."updatedAt"`;
  }
}
