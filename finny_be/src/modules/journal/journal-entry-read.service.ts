import {
  ECompanyStatus,
  EJournalEntryKind,
  EJournalEntryRelation,
  EJournalEntryStatus,
  IJournalEntry,
  IJournalEntryDetail,
  IJournalEntryImportOrigin,
  IRelatedJournalEntry,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { LockStatus, Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { fromDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { CashFlowMirrorService } from './cash-flow-mirror.service';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { EntryImportGapsService, NOTHING_LEFT } from './entry-import-gaps.service';
import { EntryImportLinesService } from './entry-import-lines.service';
import { IJournalAccess, JournalAccessService, seesPayroll } from './journal-access.service';
import { composeAllowedActions } from './journal-entry-actions.rules';
import { journalEntryErrors } from './journal-entry.errors';
import {
  ENTRY_VIEW_SELECT,
  hasHiddenLines,
  IEntryViewOptions,
  TEntryViewRow,
  toJournalEntryView,
} from './journal-entry.view';
import { hidesPay } from './journal-payroll.rules';

type TTx = Prisma.TransactionClient;

/** What the page of an entry is composed from (`composeDetail`). */
export const DETAIL_SELECT = {
  ...ENTRY_VIEW_SELECT,
  period: {
    select: {
      id: true,
      startDate: true,
      endDate: true,
      status: true,
      fiscalYear: { select: { year: true } },
    },
  },
  needsMisaReexport: true,
  payrollImport: { select: { id: true, salaryMonth: true } },
  entryImportId: true,
  company: { select: { status: true } },
} satisfies Prisma.JournalEntrySelect;

export type TDetailRow = Prisma.JournalEntryGetPayload<{ select: typeof DETAIL_SELECT }>;

const RELATION_ORDER: readonly EJournalEntryRelation[] = Object.values(EJournalEntryRelation);

/** Route 4.3 and what the writes answer: an entry of the working company, as the API shows it. */
@Injectable()
export class JournalEntryReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly postingNames: EmployeePostingNameService,
    private readonly mirrors: CashFlowMirrorService,
    private readonly importLines: EntryImportLinesService,
    private readonly importGaps: EntryImportGapsService,
  ) {}

  /** `null` when the company has no such entry. Reads with `db`, a transaction's own included. */
  async findView(
    db: TTx,
    companyId: string,
    id: string,
    options: IEntryViewOptions,
  ): Promise<IJournalEntry | null> {
    const row = await db.journalEntry.findFirst({
      where: { id, companyId },
      select: ENTRY_VIEW_SELECT,
    });
    return row === null ? null : toJournalEntryView(await this.withPostedNames(db, row), options);
  }

  /** A posted entry shows its employees under the names of that day; a draft, under today's. */
  async withPostedNames<T extends TEntryViewRow>(db: TTx, row: T): Promise<T> {
    return row.postedAt === null
      ? row
      : { ...row, lines: await this.postingNames.asPosted(db, row.lines) };
  }

  /** The entry a write just made or changed, as its author reads it. */
  async readView(user: IAuthUser, id: string): Promise<IJournalEntry> {
    const companyId = workingCompanyOf(user);
    const access = await this.access.read(user.id, companyId);
    const entry = await this.findView(this.prisma, companyId, id, {
      canSeePayroll: seesPayroll(access),
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    return entry;
  }

  /** UC 4.7: the page of one entry, whatever its status, with the buttons the reader may use. */
  async readDetail(user: IAuthUser, id: string): Promise<IJournalEntryDetail> {
    const companyId = workingCompanyOf(user);
    const [row, access] = await Promise.all([
      this.prisma.journalEntry.findFirst({ where: { id, companyId }, select: DETAIL_SELECT }),
      this.access.read(user.id, companyId),
    ]);
    if (row === null) {
      throw journalEntryErrors.notFound();
    }
    return this.composeDetail(row, access);
  }

  /** The page of an entry read with `DETAIL_SELECT`, as the reader sees it. */
  async composeDetail(row: TDetailRow, access: IJournalAccess): Promise<IJournalEntryDetail> {
    const [related, named, hasOwnCashFlowLines] = await Promise.all([
      this.findRelated(row.companyId, row),
      this.withPostedNames(this.prisma, row),
      this.hasOwnCashFlowLines(row),
    ]);
    const periodIsLocked = row.period.status === LockStatus.LOCKED;
    const canSeePayroll = seesPayroll(access);
    const view = toJournalEntryView(named, { canSeePayroll });
    return {
      ...view,
      period: {
        id: row.period.id,
        fiscalYear: row.period.fiscalYear.year,
        startDate: fromDateColumn(row.period.startDate),
        endDate: fromDateColumn(row.period.endDate),
        isLocked: periodIsLocked,
      },
      needsMisaReexport: row.needsMisaReexport,
      related,
      payrollImport:
        row.payrollImport === null
          ? null
          : {
              id: row.payrollImport.id,
              salaryMonth: fromDateColumn(row.payrollImport.salaryMonth).slice(0, 7),
            },
      entryImport: await this.readImportOrigin(row, view, canSeePayroll),
      allowedActions: composeAllowedActions({
        status: row.status,
        kind: row.kind,
        origin: row.origin,
        held: access.held,
        isMasked: hidesPay(row, { canSeePayroll }),
        hasHiddenLines: hasHiddenLines(view),
        companyIsActive: row.company.status === ECompanyStatus.Active,
        periodIsLocked,
        hasOwnCashFlowLines,
      }),
    };
  }

  /** UC 4.17: what the entry has from files, and of a draft what is left to complete. */
  private async readImportOrigin(
    row: TDetailRow,
    { lines }: Pick<IJournalEntry, 'lines'>,
    canSeePayroll: boolean,
  ): Promise<IJournalEntryImportOrigin | null> {
    const visibleLineIds = new Set(
      lines.filter(({ payrollMasked }) => !payrollMasked).map(({ id }) => id),
    );
    const { id, companyId, entryImportId, status, currencyCode, documentType } = row;
    const entry = {
      id,
      entryImportId,
      status,
      currencyCode,
      documentTypeId: documentType?.id ?? null,
    };
    const origin = await this.importLines.findOrigin(this.prisma, entry, visibleLineIds);
    if (origin === null) {
      return null;
    }
    const left =
      status === EJournalEntryStatus.Draft
        ? await this.importGaps.describeDraft(
            this.prisma,
            { id, companyId },
            { canSeePayroll, visibleLineIds },
          )
        : NOTHING_LEFT;
    return { ...origin, ...left };
  }

  private async hasOwnCashFlowLines(row: TDetailRow): Promise<boolean> {
    return row.kind === EJournalEntryKind.Reversal
      ? (await this.mirrors.findOwnLines(this.prisma, [row])).size > 0
      : row.cashFlowLines.length > 0;
  }

  /**
   * The entries tied to this one, of the same company: the original of a reversal and its
   * reversal, the entry a copy was filled from and the copies of this one.
   */
  private async findRelated(companyId: string, row: TDetailRow): Promise<IRelatedJournalEntry[]> {
    const rows = await this.prisma.journalEntry.findMany({
      where: {
        companyId,
        id: { not: row.id },
        OR: [
          ...(row.reversesEntryId === null ? [] : [{ id: row.reversesEntryId }]),
          { reversesEntryId: row.id },
          ...(row.copiedFromEntryId === null ? [] : [{ id: row.copiedFromEntryId }]),
          { copiedFromEntryId: row.id },
        ],
      },
      orderBy: [{ postingDate: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        entryNumber: true,
        status: true,
        kind: true,
        postingDate: true,
        reversalBasis: true,
        reversesEntryId: true,
        copiedFromEntryId: true,
      },
    });
    const relationsOf = (other: (typeof rows)[number]): EJournalEntryRelation[] => [
      ...(other.id === row.reversesEntryId ? [EJournalEntryRelation.Original] : []),
      ...(other.reversesEntryId === row.id ? [EJournalEntryRelation.Reversal] : []),
      ...(other.id === row.copiedFromEntryId ? [EJournalEntryRelation.CopySource] : []),
      ...(other.copiedFromEntryId === row.id ? [EJournalEntryRelation.Copy] : []),
    ];
    return rows
      .flatMap((other) =>
        relationsOf(other).map((relation): IRelatedJournalEntry => ({
          relation,
          id: other.id,
          entryNumber: other.entryNumber,
          status: other.status,
          kind: other.kind,
          postingDate: fromDateColumn(other.postingDate),
          reason: relation === EJournalEntryRelation.Reversal ? other.reversalBasis : null,
        })),
      )
      .sort((a, b) => RELATION_ORDER.indexOf(a.relation) - RELATION_ORDER.indexOf(b.relation));
  }
}
