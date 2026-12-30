import {
  EJournalRevisionKind,
  IJournalEntry,
  IJournalRevision,
  IJournalRevisionDetail,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { journalEntryErrors } from './journal-entry.errors';
import { PAY_ORIGIN_SELECT, payOriginOf } from './journal-payroll.rules';
import { composeRevisionSnapshot, readRevisionSnapshot } from './journal-revision.view';

type TTx = Prisma.TransactionClient;

/** The entry as it stood before the revision: what the row keeps of it (data-design 3.5). */
export interface IRevisedEntry {
  id: string;
  revisionCount: number;
  checksum: string | null;
  totalAmount: Prisma.Decimal;
  postedById: string | null;
  postedAt: Date | null;
  periodId: string;
}

/** Who corrects an entry, when and why. */
interface ICorrection {
  actorId: string;
  at: Date;
  reason: string;
}

export interface IRevisionWrite extends ICorrection {
  kind: EJournalRevisionKind;
  /** Read with every pay line shown, before anything changed. */
  before: IJournalEntry;
  /** `null` for a cancellation. */
  after: IJournalEntry | null;
}

const composeRevisionRow = (entry: IRevisedEntry, write: IRevisionWrite) => {
  const { checksum, postedById, postedAt } = entry;
  if (checksum === null || postedById === null || postedAt === null) {
    throw new Error(`Entry ${entry.id} is revised without the marks of its posting`);
  }
  return {
    journalEntryId: entry.id,
    revisionNo: entry.revisionCount + 1,
    kind: write.kind,
    before: composeRevisionSnapshot(write.before),
    after: write.after === null ? Prisma.DbNull : composeRevisionSnapshot(write.after),
    previousChecksum: checksum,
    previousTotalAmount: entry.totalAmount,
    previousPostedById: postedById,
    previousPostedAt: postedAt,
    previousPeriodId: entry.periodId,
    editedById: write.actorId,
    editedAt: write.at,
    reason: write.reason,
  } satisfies Prisma.JournalEntryRevisionCreateManyInput;
};

const REVISION_SELECT = {
  revisionNo: true,
  kind: true,
  editedBy: { select: { id: true, name: true } },
  editedAt: true,
  reason: true,
} satisfies Prisma.JournalEntryRevisionSelect;

type TRevisionRow = Prisma.JournalEntryRevisionGetPayload<{ select: typeof REVISION_SELECT }>;

const toRevision = (row: TRevisionRow): IJournalRevision => ({
  revisionNo: row.revisionNo,
  kind: row.kind,
  actor: { id: row.editedBy.id, name: row.editedBy.name },
  at: row.editedAt.toISOString(),
  reason: row.reason,
});

/**
 * "Lịch sử sửa" (QT-29): one row per amendment or cancellation, written in the transaction that
 * makes it and never changed after (the table refuses UPDATE and DELETE).
 */
@Injectable()
export class JournalRevisionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
  ) {}

  /**
   * Data-design 5.4 step 11, 5.5. The number follows the amendments counted on the entry: a
   * cancellation ends the entry's changes, so it takes the next one without moving the count.
   */
  async record(tx: TTx, entry: IRevisedEntry, write: IRevisionWrite): Promise<number> {
    const row = composeRevisionRow(entry, write);
    await tx.journalEntryRevision.create({ data: row });
    return row.revisionNo;
  }

  /** The cancellation of many entries at once (data-design 5.8), in one statement. */
  async recordCancellations(
    tx: TTx,
    entries: readonly { entry: IRevisedEntry; before: IJournalEntry }[],
    correction: ICorrection,
  ): Promise<void> {
    await tx.journalEntryRevision.createMany({
      data: entries.map(({ entry, before }) =>
        composeRevisionRow(entry, {
          ...correction,
          kind: EJournalRevisionKind.Cancel,
          before,
          after: null,
        }),
      ),
    });
  }

  /** Route 3.5: newest first. */
  async list(user: IAuthUser, id: string): Promise<IJournalRevision[]> {
    const companyId = workingCompanyOf(user);
    await this.assertEntry(companyId, id);
    const rows = await this.prisma.journalEntryRevision.findMany({
      where: { journalEntryId: id },
      orderBy: { revisionNo: 'desc' },
      select: REVISION_SELECT,
    });
    return rows.map(toRevision);
  }

  /** Route 3.6: "Xem bản chụp", pay hidden as on the page of the entry (QT-59 d). */
  async read(user: IAuthUser, id: string, revisionNo: number): Promise<IJournalRevisionDetail> {
    const companyId = workingCompanyOf(user);
    const [entry, access] = await Promise.all([
      this.assertEntry(companyId, id),
      this.access.read(user.id, companyId),
    ]);
    const row = await this.prisma.journalEntryRevision.findUnique({
      where: { journalEntryId_revisionNo: { journalEntryId: id, revisionNo } },
      select: { ...REVISION_SELECT, before: true, after: true },
    });
    if (row === null) {
      throw journalEntryErrors.partNotFound('revision');
    }
    const options = { canSeePayroll: seesPayroll(access) };
    return {
      ...toRevision(row),
      before: readRevisionSnapshot(row.before, entry, options),
      after: row.after === null ? null : readRevisionSnapshot(row.after, entry, options),
    };
  }

  private async assertEntry(companyId: string, id: string) {
    const entry = await this.prisma.journalEntry.findFirst({
      where: { id, companyId },
      select: { id: true, ...PAY_ORIGIN_SELECT },
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    return { id: entry.id, origin: payOriginOf(entry) };
  }
}
