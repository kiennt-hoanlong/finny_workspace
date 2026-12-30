import {
  DISCREPANCY_ATTACHMENT_MAX_COUNT,
  DISCREPANCY_NOTE_MAX_LENGTH,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyStatus,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  IResolvedDiscrepancies,
  IResolveDiscrepancyInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { BalanceDiscrepancy, Prisma, StoredFilePurpose } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { requireText } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { reconciliationErrors } from './balance-reconciliation.errors';
import { computeDifference, IMarking, isSameMarking } from './balance-reconciliation.rules';
import { toComparedBalance } from './balance-reconciliation.view';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { JournalDraftWriterService } from './journal-draft-writer.service';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerCheckNoticesService } from './ledger-check-notices.service';
import { systemClock, TClock } from './ledger-check-runs.service';
import { LedgerWriteService } from './ledger-write.service';

const MARKED_LINE_SELECT = {
  id: true,
  runId: true,
  partyKey: true,
  storedDebit: true,
  recomputedDebit: true,
  storedCredit: true,
  recomputedCredit: true,
  storedClosing: true,
  recomputedClosing: true,
} satisfies Prisma.BalanceDiscrepancySelect;

type TMarkedLine = Pick<BalanceDiscrepancy, keyof typeof MARKED_LINE_SELECT>;

/** The balance a line is about: its lines in every run are one row on the screen. */
const BALANCE_SELECT = {
  periodId: true,
  accountId: true,
  partyKey: true,
  employeeId: true,
} satisfies Prisma.BalanceDiscrepancySelect;

type TMarkedBalance = Pick<BalanceDiscrepancy, keyof typeof BALANCE_SELECT>;

/**
 * The lines behind the row a line is in. Someone who does not see pay has one row for the employees
 * of an account: marking it closes them all, never one of them (UC 4.13, "Che dòng lương").
 */
const linesOfRow = (
  { periodId, accountId, partyKey, employeeId }: TMarkedBalance,
  seesPay: boolean,
): Prisma.BalanceDiscrepancyWhereInput =>
  employeeId !== null && !seesPay
    ? { periodId, accountId, employeeId: { not: null } }
    : { periodId, accountId, partyKey };

/** A run has one row for them: what whoever marked it sees closed, not how many employees. */
const countRows = (lines: readonly { runId: string }[]): number =>
  new Set(lines.map(({ runId }) => runId)).size;

/** The line named by whoever marks its row. */
interface IMarkedRow {
  companyId: string;
  lineId: string;
  seesPay: boolean;
}

const isAlreadyResolved = (error: unknown): boolean =>
  error instanceof AppException && error.code === EApiErrorCode.DiscrepancyAlreadyResolved;

/** "Đánh dấu đã xử lý" (UC 4.13, QT-58 a, route 7.4). */
@Injectable()
export class BalanceDiscrepancyResolveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerWriteService,
    private readonly drafts: JournalDraftWriterService,
    private readonly notices: LedgerCheckNoticesService,
    private readonly access: JournalAccessService,
  ) {}

  /**
   * Closes the lines of the row named, once: the same person who sends the same marking again is
   * answered as the first time, and nothing is written again (`isSameMarking`).
   */
  async resolve(
    user: IAuthUser,
    id: string,
    input: IResolveDiscrepancyInput,
    audit: IAuditContext,
    clock: TClock = systemClock,
  ): Promise<IResolvedDiscrepancies> {
    const companyId = workingCompanyOf(user);
    const { storedFileIds } = input;
    const note = requireText('note', input.note, DISCREPANCY_NOTE_MAX_LENGTH);
    if (storedFileIds.length > DISCREPANCY_ATTACHMENT_MAX_COUNT) {
      throw reconciliationErrors.attachmentLimit();
    }
    const marking: IMarking = { actorId: user.id, note, storedFileIds };
    const seesPay = seesPayroll(await this.access.read(user.id, companyId));
    const row: IMarkedRow = { companyId, lineId: id, seesPay };
    try {
      return await this.closeLines(row, marking, audit, clock);
    } catch (error) {
      // Read once the refusal undid all of it: of two presses at once, the first is committed.
      const repeated = isAlreadyResolved(error) ? await this.findRepeated(row, marking) : null;
      if (repeated === null) {
        throw error;
      }
      return repeated;
    }
  }

  /** The marking `marking` repeats, by what it closed; `null` when it repeats none. */
  private async findRepeated(
    { companyId, lineId, seesPay }: IMarkedRow,
    marking: IMarking,
  ): Promise<IResolvedDiscrepancies | null> {
    const line = await this.prisma.balanceDiscrepancy.findFirst({
      where: { id: lineId, companyId },
      select: {
        ...BALANCE_SELECT,
        resolution: true,
        note: true,
        resolvedById: true,
        resolvedAt: true,
        attachments: { select: { storedFileId: true } },
      },
    });
    if (line === null || !isSameMarking(line, marking)) {
      return null;
    }
    const { resolvedById, resolvedAt } = line;
    // One marking gives every line it closes the same moment.
    const closed = await this.prisma.balanceDiscrepancy.findMany({
      where: { companyId, ...linesOfRow(line, seesPay), resolvedById, resolvedAt },
      select: { runId: true },
    });
    return { closedCount: countRows(closed) };
  }

  /**
   * Closes every open line behind the row of the line named, whichever run found it. The files go
   * with each line closed, since each is read on its own later. Only lines still open are closed, by
   * one statement: a run or another person who was first leaves nothing to close, and the marking is
   * refused whole (pair 9). It is one marking, with one notice, however many lines it closes.
   */
  private closeLines(
    { companyId, lineId, seesPay }: IMarkedRow,
    { actorId, note, storedFileIds }: IMarking,
    audit: IAuditContext,
    clock: TClock,
  ): Promise<IResolvedDiscrepancies> {
    // No amount of the books moves, so no posting waits for this.
    return this.ledger.run(companyId, { audit, holdBooks: false }, async (tx) => {
      const { status } = await tx.company.findUniqueOrThrow({
        where: { id: companyId },
        select: { status: true },
      });
      if (status !== ECompanyStatus.Active) {
        throw journalEntryErrors.companyInactive();
      }
      const line = await tx.balanceDiscrepancy.findFirst({
        where: { id: lineId, companyId },
        select: { ...BALANCE_SELECT, run: { select: { startedAt: true } } },
      });
      if (line === null) {
        throw reconciliationErrors.discrepancyNotFound();
      }
      const { periodId, accountId } = line;
      const at = clock();
      await this.drafts.takeOwnFiles(
        tx,
        companyId,
        storedFileIds.map((storedFileId) => ({ storedFileId })),
        { actorId, at, purpose: StoredFilePurpose.RECONCILIATION_EVIDENCE },
      );
      const closed: TMarkedLine[] = await tx.balanceDiscrepancy.updateManyAndReturn({
        where: { companyId, ...linesOfRow(line, seesPay), status: EDiscrepancyStatus.Open },
        data: {
          status: EDiscrepancyStatus.Resolved,
          resolution: EDiscrepancyResolution.Manual,
          note,
          resolvedById: actorId,
          resolvedAt: at,
        },
        select: MARKED_LINE_SELECT,
      });
      if (!closed.some(({ id }) => id === lineId)) {
        throw reconciliationErrors.discrepancyAlreadyResolved();
      }
      await tx.balanceDiscrepancyAttachment.createMany({
        data: closed.flatMap(({ id: discrepancyId }) =>
          storedFileIds.map((storedFileId) => ({
            discrepancyId,
            storedFileId,
            attachedById: actorId,
            attachedAt: at,
          })),
        ),
      });
      return {
        result: { closedCount: countRows(closed) },
        auditEntries: closed.map((marked) => ({
          action: EAuditAction.ConfirmDifference,
          objectType: EAuditObjectType.BalanceDiscrepancy,
          module: EAuditModule.Fin13,
          objectId: marked.id,
          companyId,
          before: { status: EDiscrepancyStatus.Open },
          after: {
            status: EDiscrepancyStatus.Resolved,
            resolution: EDiscrepancyResolution.Manual,
            note,
            periodId,
            accountId,
            partyKey: marked.partyKey,
            difference: computeDifference(toComparedBalance(marked)),
            storedFileIds,
          },
        })),
        noticeIds: await this.notices.recordResolved(tx, {
          companyId,
          actorId,
          at,
          startedAt: line.run.startedAt ?? at,
          periodId,
        }),
      };
    });
  }
}
